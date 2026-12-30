import { createApp } from './app.js';
import { env, isProduction } from './config/env.js';
import { initErrorReporting, reportCrash } from './lib/error-reporting.js';
import { logger } from './lib/logger.js';
import {
  idStorageReady,
  isStorageConfigured,
  projectRefFromUrl,
  storageKeyClaims,
} from './lib/storage.js';
import { idHashReady } from './modules/verification/id-number.js';
import { startIdRetention } from './modules/verification/retention.js';
import { startMessageExpiry } from './modules/conversations/message-expiry.js';
import { startOrphanCleanup } from './modules/media/orphans.js';
import { builtSiteDir } from './modules/site/site.js';
import { closeDatabase } from './db/index.js';

// Before anything takes a request, so the first failure is not the one missed.
const reportingAs = initErrorReporting();

const siteDir = builtSiteDir();
const app = createApp({ siteDir });

const server = app.listen(env.PORT, () => {
  logger.info(`Bilikha API listening on http://localhost:${env.PORT} [${env.NODE_ENV}]`);
  logger.info(
    reportingAs
      ? `Error reporting is on, as ${reportingAs}`
      : 'SENTRY_DSN is not set — errors are logged here and reported nowhere else.',
  );

  if (!siteDir && isProduction) {
    logger.error('frontend/dist is missing — only the API is served, and every page answers 404.');
  }

  // Loud, because the symptom otherwise is "images silently do nothing".
  if (!isStorageConfigured()) {
    logger.warn(
      'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set — avatar and offer images are disabled. Everything else works.',
    );
  } else {
    const { role, ref } = storageKeyClaims();
    const urlRef = projectRefFromUrl();

    if (role !== 'service_role') {
      logger.warn(
        { role: role ?? 'unknown' },
        'SUPABASE_SERVICE_ROLE_KEY does not carry the service_role claim — this is probably the anon key. Uploads will fail until it is replaced.',
      );
    }
    // A service_role key from another project decodes perfectly and fails only
    // at the first upload, as "signature verification failed". The ref claim
    // names the project the key was issued for, so the mismatch is visible here.
    if (ref && urlRef && ref !== urlRef) {
      logger.warn(
        { keyRef: ref, urlRef },
        'SUPABASE_SERVICE_ROLE_KEY was issued for a different Supabase project than SUPABASE_URL points at. Uploads will fail with "signature verification failed".',
      );
    }

    // ID uploads are refused until the bucket is private and limited, so say
    // so at boot rather than at the first new registration (ADR 0057).
    void idStorageReady().then((ready) => {
      if (!ready) {
        logger.warn(
          { bucket: env.SUPABASE_ID_BUCKET },
          'The ID bucket is missing, public, or has no size or type limits — ID uploads are refused until it is a private bucket with both limits set.',
        );
      }
    });
  }

  // Deletes ID photos 7 days after their decision (ADR 0057). Here, never in
  // createApp, so nothing that only builds the app ever starts it.
  startIdRetention();
  // Deletes expired message files and warns both people 3 days before
  // (ADR 0060). Beside the ID pass, for the same reason.
  startMessageExpiry();
  // Deletes stored files nothing refers to any more, once a day (ADR 0063).
  startOrphanCleanup();

  if (!idHashReady()) {
    logger.warn(
      'ID_HASH_SECRET is not set — ID numbers cannot be recorded, so ID decisions that need one answer 503.',
    );
  }
});

/**
 * Stop accepting new connections, let in-flight requests finish, then release
 * the Postgres pool. The 10s ceiling keeps a stuck request from blocking a
 * deploy indefinitely.
 */
async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down`);

  const forceExit = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async () => {
    try {
      await closeDatabase();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, 'Error during shutdown');
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

/**
 * A crash is logged, reported, and then exits — reporting first, because the
 * exit is what makes it otherwise invisible: Render restarts the service and
 * the only trace is a log line nobody was watching.
 */
async function crash(error: unknown, kind: 'uncaughtException' | 'unhandledRejection') {
  logger.fatal({ err: error }, kind === 'unhandledRejection' ? 'Unhandled promise rejection' : 'Uncaught exception');
  await reportCrash(error, kind);
  process.exit(1);
}

process.on('unhandledRejection', (reason) => void crash(reason, 'unhandledRejection'));
// Listening replaces Node's own print-and-exit, so crash() must exit itself.
process.on('uncaughtException', (error) => void crash(error, 'uncaughtException'));
