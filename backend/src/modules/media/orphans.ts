import { gt, lte } from 'drizzle-orm';
import { env } from '../../config/env.js';
import type { UploadDestination } from '../../contracts/media.js';
import { db } from '../../db/index.js';
import {
  creativeProfiles,
  mediaUploads,
  messageAttachments,
  offerImages,
  organizations,
  users,
} from '../../db/schema/index.js';
import { AppError } from '../../lib/http-error.js';
import { logger } from '../../lib/logger.js';
import { storageBelongsToDatabase } from '../../lib/storage-safety.js';
import { deleteObject, isStorageConfigured, listObjects, type StoredObject } from '../../lib/storage.js';
import { MEDIA_KINDS, UPLOAD_LIMITS, bucketFor } from './media.limits.js';

/**
 * Stored files nothing refers to any more (ADR 0063): an upload somebody closed
 * the page on, or a delete that storage refused. The API removes them once a
 * day, and `npm run media:prune` does the same by hand.
 *
 * The ID bucket is never listed or touched: ID photos have their own pass.
 */

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const FIRST_RUN_DELAY_MS = 2 * 60 * 1000;

/** Twice as long as an upload ticket lasts, so an upload in progress is never touched. */
export const ORPHAN_AGE_MS = 2 * DAY_MS;

/** Files per pass. The next day picks up what one pass leaves. */
const BATCH = 200;

export interface Orphan {
  bucket: string;
  object: StoredObject;
}

export interface OrphanSearch {
  orphans: Orphan[];
  /** Stored files the database does refer to. None at all means the wrong database. */
  inUse: number;
  /** Buckets that could not be listed, so nothing in them is reported. */
  skipped: string[];
}

/** Every offer and message bucket. Never the ID bucket. */
function mediaBuckets(): string[] {
  const destinations = Object.keys(UPLOAD_LIMITS) as UploadDestination[];
  return [
    ...new Set(destinations.flatMap((destination) => MEDIA_KINDS.map((kind) => bucketFor(kind, destination)))),
  ].filter((bucket) => bucket !== env.SUPABASE_ID_BUCKET);
}

/** `bucket/key` of every file a row refers to. A new column that names a file must be added here. */
async function filesInUse(now: Date): Promise<Set<string>> {
  const [photos, logos, covers, offerFiles, messageFiles, uploads] = await Promise.all([
    // Pending photos, logos and covers count too: they wait for review (ADR 0058).
    db.select({ key: users.avatarKey, pending: users.avatarPendingKey }).from(users),
    db.select({ key: organizations.logoKey, pending: organizations.logoPendingKey }).from(organizations),
    db
      .select({
        key: creativeProfiles.coverKey,
        smallKey: creativeProfiles.coverSmallKey,
        pendingKey: creativeProfiles.coverPendingKey,
        pendingSmallKey: creativeProfiles.coverPendingSmallKey,
      })
      .from(creativeProfiles),
    db
      .select({ kind: offerImages.kind, objectKey: offerImages.objectKey, thumbKey: offerImages.thumbKey })
      .from(offerImages),
    db
      .select({
        kind: messageAttachments.kind,
        objectKey: messageAttachments.objectKey,
        thumbKey: messageAttachments.thumbKey,
      })
      .from(messageAttachments),
    db
      .select({
        destination: mediaUploads.destination,
        bucket: mediaUploads.bucket,
        objectKey: mediaUploads.objectKey,
        thumbKey: mediaUploads.thumbKey,
      })
      .from(mediaUploads)
      .where(gt(mediaUploads.expiresAt, now)),
  ]);

  const used = new Set<string>();
  const add = (bucket: string, key: string | null) => {
    if (key) used.add(`${bucket}/${key}`);
  };
  const publicImages = bucketFor('image');
  for (const row of [...photos, ...logos]) {
    add(publicImages, row.key);
    add(publicImages, row.pending);
  }
  for (const row of covers) {
    for (const key of [row.key, row.smallKey, row.pendingKey, row.pendingSmallKey]) add(publicImages, key);
  }
  for (const row of offerFiles) {
    add(bucketFor(row.kind), row.objectKey);
    add(publicImages, row.thumbKey);
  }
  // A message's thumbnail or poster lives in the private message image bucket.
  for (const row of messageFiles) {
    add(bucketFor(row.kind, 'message'), row.objectKey);
    add(bucketFor('image', 'message'), row.thumbKey);
  }
  for (const row of uploads) {
    add(row.bucket, row.objectKey);
    add(bucketFor('image', row.destination), row.thumbKey);
  }
  return used;
}

/** Deletes upload tickets that expired, so the files they held can be found. */
export async function deleteExpiredTickets(now: Date = new Date()): Promise<number> {
  const expired = await db
    .delete(mediaUploads)
    .where(lte(mediaUploads.expiresAt, now))
    .returning({ id: mediaUploads.id });
  return expired.length;
}

/**
 * Files at least 48 hours old that no row refers to. Storage is listed first
 * and the database read after it, so a file attached in between is seen as in
 * use.
 */
export async function findOrphans(now: Date = new Date()): Promise<OrphanSearch> {
  const stored: Orphan[] = [];
  const skipped: string[] = [];
  for (const bucket of mediaBuckets()) {
    try {
      for (const object of await listObjects('', bucket)) stored.push({ bucket, object });
    } catch (error) {
      if (error instanceof AppError && error.code === 'STORAGE_UNCONFIGURED') throw error;
      skipped.push(bucket);
    }
  }

  const used = await filesInUse(now);
  const isUsed = ({ bucket, object }: Orphan) => used.has(`${bucket}/${object.name}`);
  return {
    orphans: stored.filter(
      (file) =>
        !isUsed(file) &&
        file.object.updatedAt !== null &&
        now.getTime() - new Date(file.object.updatedAt).getTime() >= ORPHAN_AGE_MS,
    ),
    inUse: stored.filter(isUsed).length,
    skipped,
  };
}

/**
 * One pass. Returns the files deleted. Never throws: every error is logged and
 * the next day tries again.
 *
 * It deletes nothing when the database knows none of the stored files. That is
 * what a swapped or empty database looks like, and there every real photo would
 * seem unused.
 */
export async function runOrphanCleanup(now: Date = new Date()): Promise<number> {
  if (!isStorageConfigured() || !storageBelongsToDatabase()) return 0;

  let search: OrphanSearch;
  try {
    await deleteExpiredTickets(now);
    search = await findOrphans(now);
  } catch (error) {
    logger.error({ err: error }, 'Unused files: could not look for them');
    return 0;
  }

  const { orphans, inUse } = search;
  if (orphans.length === 0) return 0;
  if (inUse === 0) {
    logger.error(
      { unused: orphans.length },
      'Unused files: this database knows none of the stored files, so nothing was deleted. Check that DATABASE_URL and SUPABASE_URL belong to the same environment.',
    );
    return 0;
  }

  let deleted = 0;
  let bytes = 0;
  for (const { bucket, object } of orphans.slice(0, BATCH)) {
    try {
      await deleteObject(object.name, bucket);
      deleted += 1;
      bytes += object.size ?? 0;
    } catch (error) {
      logger.error({ err: error, bucket }, 'Unused files: could not delete one; the next run tries again');
    }
  }
  logger.info({ deleted, bytes, left: orphans.length - deleted }, 'Unused files: deleted');
  return deleted;
}

/**
 * Daily in the API process, and two minutes after start. Called from
 * `index.ts` only — never from `createApp`, so tests and scripts that build the
 * app never start it. The timers do not hold the process open.
 */
export function startOrphanCleanup(): void {
  if (!isStorageConfigured()) return;
  const run = () => void runOrphanCleanup();
  setTimeout(run, FIRST_RUN_DELAY_MS).unref();
  setInterval(run, DAY_MS).unref();
}
