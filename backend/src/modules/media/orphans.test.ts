import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/index.js';
import {
  creativeProfiles,
  mediaUploads,
  messageAttachments,
  messages,
  offerImages,
  organizations,
  users,
} from '../../db/schema/index.js';
import { storageBelongsToDatabase } from '../../lib/storage-safety.js';
import { deleteObject, listObjects, type StoredObject } from '../../lib/storage.js';
import { makeConversation, makeCreative, makeOffer, makeUser } from '../../test/factories.js';
import { runOrphanCleanup } from './orphans.js';

/**
 * The daily clean-up of files nothing refers to (ADR 0063). Storage is a map in
 * memory; the test turns storage "on" itself, because the test setup turns it
 * off whatever this machine's .env holds.
 */
vi.mock('../../lib/storage.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/storage.js')>();
  return { ...actual, deleteObject: vi.fn(), listObjects: vi.fn() };
});
vi.mock('../../lib/storage-safety.js', () => ({ storageBelongsToDatabase: vi.fn() }));

const HOUR = 60 * 60 * 1000;
const NOW = new Date('2026-12-30T08:00:00Z');
const saved = { url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_ROLE_KEY };

let stored: Map<string, StoredObject[]>;

/** Puts a file in a bucket and returns its key. */
function store(bucket: string, name = `x/${randomUUID()}.webp`, ageHours = 72): string {
  const object = {
    name,
    updatedAt: new Date(NOW.getTime() - ageHours * HOUR).toISOString(),
    size: 1000,
    mimetype: 'image/webp',
  };
  stored.set(bucket, [...(stored.get(bucket) ?? []), object]);
  return name;
}

const left = (bucket: string) => (stored.get(bucket) ?? []).map((object) => object.name);

/** A photo somebody is using, so the database knows at least one file. */
async function someonesPhoto() {
  const key = store('media');
  const user = await makeUser({ avatarKey: key });
  return { key, user };
}

beforeEach(() => {
  env.SUPABASE_URL = 'http://storage.test';
  env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key-for-tests-only';
  stored = new Map();
  vi.mocked(storageBelongsToDatabase).mockReset().mockReturnValue(true);
  vi.mocked(listObjects)
    .mockReset()
    .mockImplementation(async (_prefix, bucket = 'media') => [...(stored.get(bucket) ?? [])]);
  vi.mocked(deleteObject)
    .mockReset()
    .mockImplementation(async (key, bucket = 'media') => {
      stored.set(bucket, (stored.get(bucket) ?? []).filter((object) => object.name !== key));
    });
});

afterEach(() => {
  env.SUPABASE_URL = saved.url;
  env.SUPABASE_SERVICE_ROLE_KEY = saved.key;
});

describe('cleaning up unused files', () => {
  it('deletes a file nothing refers to, from its own bucket', async () => {
    const { key } = await someonesPhoto();
    store('media');
    store('media-video', 'offers/a/b.mp4');
    store('media-messages', 'messages/a/b.webp');

    expect(await runOrphanCleanup(NOW)).toBe(3);

    expect(left('media')).toEqual([key]);
    expect(left('media-video')).toEqual([]);
    expect(left('media-messages')).toEqual([]);
  });

  it('keeps every file a row refers to, approved or waiting for review', async () => {
    const { user, profile } = await makeCreative();
    const offer = await makeOffer(profile.id);
    const client = await makeUser();
    const conversation = await makeConversation(client.id, profile);
    const [message] = await db
      .insert(messages)
      .values({ conversationId: conversation.id, senderUserId: client.id, body: '' })
      .returning();

    await db.update(users).set({ avatarKey: store('media'), avatarPendingKey: store('media') }).where(eq(users.id, user.id));
    await db
      .update(creativeProfiles)
      .set({
        coverKey: store('media'),
        coverSmallKey: store('media'),
        coverPendingKey: store('media'),
        coverPendingSmallKey: store('media'),
      })
      .where(eq(creativeProfiles.id, profile.id));
    await db.insert(organizations).values({
      name: 'Test Collective',
      slug: `test-${randomUUID().slice(0, 8)}`,
      municipalityId: user.municipalityId!,
      logoKey: store('media'),
      logoPendingKey: store('media'),
    });
    await db.insert(offerImages).values({
      offerId: offer.id,
      kind: 'video',
      objectKey: store('media-video'),
      thumbKey: store('media'),
      mimeType: 'video/mp4',
      sizeBytes: 1000,
      durationSeconds: 5,
      sortOrder: 0,
    });
    await db.insert(messageAttachments).values({
      messageId: message!.id,
      kind: 'video',
      objectKey: store('media-messages-video'),
      thumbKey: store('media-messages'),
      mimeType: 'video/mp4',
      sizeBytes: 1000,
      durationSeconds: 5,
      expiresAt: new Date(NOW.getTime() + HOUR),
    });

    expect(await runOrphanCleanup(NOW)).toBe(0);
    expect(deleteObject).not.toHaveBeenCalled();
    expect(left('media')).toHaveLength(9);
  });

  it('leaves a new file alone until it is 48 hours old', async () => {
    await someonesPhoto();
    store('media', 'x/new.webp', 47);
    store('media', 'x/old.webp', 48);

    expect(await runOrphanCleanup(NOW)).toBe(1);
    expect(left('media')).toContain('x/new.webp');
    expect(left('media')).not.toContain('x/old.webp');
  });

  it('keeps the file of an upload still in progress, and clears an expired one', async () => {
    const { user } = await someonesPhoto();
    const { profile } = await makeCreative();
    const offer = await makeOffer(profile.id);
    const ticket = (objectKey: string, expiresInHours: number) => ({
      userId: user.id,
      destination: 'offer' as const,
      offerId: offer.id,
      kind: 'video' as const,
      bucket: 'media-video',
      objectKey,
      mimeType: 'video/mp4',
      sizeBytes: 1000,
      reservedBytes: 1000,
      expiresAt: new Date(NOW.getTime() + expiresInHours * HOUR),
    });
    const current = store('media-video');
    const expired = store('media-video');
    await db.insert(mediaUploads).values([ticket(current, 1), ticket(expired, -1)]);

    expect(await runOrphanCleanup(NOW)).toBe(1);

    expect(left('media-video')).toEqual([current]);
    expect((await db.select().from(mediaUploads)).map((row) => row.objectKey)).toEqual([current]);
  });

  it('deletes nothing when the database knows none of the stored files', async () => {
    store('media');
    store('media');

    expect(await runOrphanCleanup(NOW)).toBe(0);
    expect(deleteObject).not.toHaveBeenCalled();
  });

  it('deletes nothing when a local database points at hosted storage', async () => {
    await someonesPhoto();
    store('media');
    vi.mocked(storageBelongsToDatabase).mockReturnValue(false);

    expect(await runOrphanCleanup(NOW)).toBe(0);
    expect(listObjects).not.toHaveBeenCalled();
  });

  it('never lists the ID bucket', async () => {
    await someonesPhoto();
    await runOrphanCleanup(NOW);

    const listed = vi.mocked(listObjects).mock.calls.map(([, bucket]) => bucket);
    expect(listed).toHaveLength(8);
    expect(listed).not.toContain(env.SUPABASE_ID_BUCKET);
  });

  it('carries on after a bucket that cannot be listed and a file that cannot be deleted', async () => {
    await someonesPhoto();
    store('media', 'x/stuck.webp');
    store('media', 'x/fine.webp');
    const list = vi.mocked(listObjects).getMockImplementation()!;
    vi.mocked(listObjects).mockImplementation(async (prefix, bucket) => {
      if (bucket === 'media-audio') throw new Error('no such bucket');
      return list(prefix, bucket);
    });
    const remove = vi.mocked(deleteObject).getMockImplementation()!;
    vi.mocked(deleteObject).mockImplementation(async (key, bucket) => {
      if (key === 'x/stuck.webp') throw new Error('storage is down');
      return remove(key, bucket);
    });

    expect(await runOrphanCleanup(NOW)).toBe(1);
    expect(left('media')).toContain('x/stuck.webp');
    expect(left('media')).not.toContain('x/fine.webp');
  });
});
