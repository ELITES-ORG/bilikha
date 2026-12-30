/**
 * Lists stored files that nothing refers to and that are at least 48 hours old,
 * in the four offer buckets and the four private message buckets. With --delete
 * it removes them, after first deleting expired upload tickets, so the files
 * those held count too.
 *
 * The API does the same once a day (ADR 0063). This exists to look first, to
 * run it now, or to clear more than one day's batch. The ID bucket is never
 * listed or touched.
 *
 * Usage:
 *   npm run media:prune           # dry run
 *   npm run media:prune -- --delete
 */
import { closeDatabase } from '../db/index.js';
import { deleteObject } from '../lib/storage.js';
import { storageBelongsToDatabase } from '../lib/storage-safety.js';
import { deleteExpiredTickets, findOrphans } from '../modules/media/orphans.js';

/** Deleting is refused when the database and the bucket are different environments. */
function assertNotDevDatabaseAgainstRemoteStorage() {
  if (!storageBelongsToDatabase()) {
    throw new Error(
      'Refusing to delete: DATABASE_URL is a local database but SUPABASE_URL is a hosted '
        + 'project. Every production object would look like an orphan. Run this where the '
        + 'database and the bucket belong to the same environment.',
    );
  }
}

async function main() {
  const shouldDelete = process.argv.includes('--delete');
  if (shouldDelete) {
    assertNotDevDatabaseAgainstRemoteStorage();
    console.log(`Deleted ${await deleteExpiredTickets()} expired upload ticket(s).`);
  }

  const { orphans, inUse, skipped } = await findOrphans();
  for (const bucket of skipped) console.log(`bucket ${bucket} could not be listed (missing?), skipped`);

  if (orphans.length === 0) {
    console.log('No unused files older than 48 hours.');
    return;
  }

  console.log(`${orphans.length} unused file(s) older than 48 hours, beside ${inUse} in use:`);
  for (const { bucket, object } of orphans) {
    console.log(`  ${bucket}/${object.name}  (updated ${object.updatedAt})`);
  }

  if (!shouldDelete) {
    console.log('\nDry run. Pass --delete to remove them.');
    return;
  }

  if (inUse === 0) {
    throw new Error(
      'Refusing to delete: this database knows none of the stored files. '
        + 'Check that DATABASE_URL and SUPABASE_URL belong to the same environment.',
    );
  }

  for (const { bucket, object } of orphans) {
    await deleteObject(object.name, bucket);
    console.log(`deleted ${bucket}/${object.name}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase();
  });
