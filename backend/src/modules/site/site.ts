import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Router, type Request, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from '../../config/env.js';
import { deploymentEnvironment } from '../../lib/error-reporting.js';
import { logger } from '../../lib/logger.js';
import { shareRouter } from '../share/share.routes.js';

/**
 * The website, served by the API's own process (ADR 0062). One service per
 * environment means the page and `/api` share an origin, which is what keeps
 * the session cookie first-party.
 *
 * Mounted before the session middleware: a page or a script is public and must
 * never cost a database read.
 */

/**
 * The Sentry organisation `/e/:project` forwards to. The browser's copy is
 * `TUNNEL_HOST` in `frontend/src/lib/error-reporting-client.ts`; a test there
 * fails if the two differ.
 */
export const TUNNEL_HOST = 'o4512218682359808.ingest.us.sentry.io';

/** Apps that fetch a shared link to draw its preview (ADR 0056). */
const CRAWLER =
  /facebookexternalhit|Facebot|Twitterbot|Slackbot|WhatsApp|TelegramBot|Discordbot|LinkedInBot/;

/** `frontend/dist`, the same distance from `src/` in dev and `dist/` once built. */
const BUILT_SITE = fileURLToPath(new URL('../../../../frontend/dist', import.meta.url));

/** Where the built site is, or undefined when only the API was built. */
export function builtSiteDir(): string | undefined {
  return existsSync(path.join(BUILT_SITE, 'index.html')) ? BUILT_SITE : undefined;
}

function isApi(req: Request): boolean {
  return req.path === '/api' || req.path.startsWith('/api/');
}

/**
 * Browser error reports, passed on to Sentry (ADR 0053). Ad-blockers block
 * sentry.io, so the page posts here instead. Only a numeric project of our own
 * organisation, so this can never be pointed anywhere else.
 */
const forwardErrorReport: RequestHandler = async (req, res) => {
  const project = String(req.params.project);
  if (!/^\d+$/.test(project)) {
    res.status(404).end();
    return;
  }
  try {
    const answer = await fetch(`https://${TUNNEL_HOST}/api/${project}/envelope/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : '',
      signal: AbortSignal.timeout(5_000),
    });
    res.status(answer.status).end();
  } catch (error) {
    // A lost report must not become an error of its own.
    logger.warn({ err: error }, 'Could not forward a browser error report');
    res.status(502).end();
  }
};

/** Generous for a page that is failing, and a ceiling on anyone flooding Sentry. */
const reportLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

export function createSite(siteDir: string, branch: string | undefined = env.RENDER_GIT_BRANCH): Router {
  const site = Router();
  const indexHtml = path.join(siteDir, 'index.html');

  // Only the live site may be indexed.
  if (deploymentEnvironment(branch) !== 'production') {
    site.use((_req, res, next) => {
      res.set('X-Robots-Tag', 'noindex');
      next();
    });
  }

  site.post(
    '/e/:project',
    reportLimiter,
    express.raw({ type: () => true, limit: '1mb' }),
    forwardErrorReport,
  );

  // Everything below is the website. The API keeps its own, stricter headers.
  const pages = Router();

  // No Content-Security-Policy: helmet's default would block the inline theme
  // script and every photo and upload on Supabase. The page had none before.
  pages.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // `/creatives/:slug` and `/offers/:id`: a crawler gets the preview card.
  pages.use((req, res, next) => {
    if (CRAWLER.test(req.get('user-agent') ?? '')) shareRouter(req, res, next);
    else next();
  });

  // Names under /assets carry a hash of their content, so they never change. A
  // missing one is a 404, never index.html: see ADR 0040.
  pages.use(
    '/assets',
    express.static(path.join(siteDir, 'assets'), { immutable: true, maxAge: '1y', index: false }),
    (_req, res) => {
      res.status(404).set('Cache-Control', 'no-store').type('text').send('Not found');
    },
  );

  // `no-cache` means "ask first", so a deploy reaches an open tab (ADR 0040).
  const revalidate = { setHeaders: (res: express.Response) => void res.set('Cache-Control', 'no-cache') };
  pages.use(express.static(siteDir, { index: false, ...revalidate }));

  pages.use((_req, res) => {
    res.set({ 'Cache-Control': 'no-cache', Vary: 'User-Agent' });
    res.sendFile(indexHtml, { cacheControl: false });
  });

  site.use((req, res, next) => {
    const readsPage = (req.method === 'GET' || req.method === 'HEAD') && !isApi(req);
    if (readsPage) pages(req, res, next);
    else next();
  });

  return site;
}
