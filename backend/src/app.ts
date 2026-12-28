import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import session from 'express-session';
import { pinoHttp } from 'pino-http';
import { env, isProduction } from './config/env.js';
import { reportServerErrors } from './lib/error-reporting.js';
import { logger } from './lib/logger.js';
import { DrizzleSessionStore } from './lib/session-store.js';
import { createSite } from './modules/site/site.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';

/**
 * A directory search can be a person's name. The request log keeps the rest of
 * the URL for tracing and replaces what was searched for.
 */
export function redactSearch(url: string): string {
  const queryAt = url.indexOf('?');
  if (queryAt === -1) return url;
  const params = new URLSearchParams(url.slice(queryAt + 1));
  if (!params.has('q')) return url;
  params.set('q', 'redacted');
  return `${url.slice(0, queryAt)}?${params.toString()}`;
}

/**
 * What the request log records about a request: its id, method and URL — never
 * the body, which can hold an ID number an administrator typed (ADR 0057) or a
 * password, and never the headers, which hold the session cookie.
 */
export function requestLogFields(req: { id?: unknown; method?: string; url?: string }) {
  return { id: req.id, method: req.method, url: redactSearch(req.url ?? '') };
}

/** With `siteDir`, the app also serves the built website from it (ADR 0062). */
export function createApp({ siteDir }: { siteDir?: string } = {}): Express {
  const app = express();

  // The proxies in front of the app. Counting them exactly is deliberate:
  // `true` would trust the whole X-Forwarded-For chain, letting a client
  // spoof its address and bypass rate limiting entirely.
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  // First, so a 5xx from any layer below — the session store included — is
  // reported. Does nothing when SENTRY_DSN is unset.
  app.use(reportServerErrors);
  app.use(compression());
  if (siteDir) app.use(createSite(siteDir));
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(
    session({
      name: 'bilikha.sid',
      secret: env.SESSION_SECRET,
      store: new DrizzleSessionStore(),
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        // Lax keeps the session on normal top-level navigation while blocking
        // it on cross-site POSTs — the CSRF surface that matters here.
        sameSite: 'lax',
        secure: isProduction,
        maxAge: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
        path: '/',
      },
    }),
  );
  app.use(
    pinoHttp({
      logger,
      // pino-http's defaults log every request and response header. That is
      // noisy enough to matter on a metered log quota, and once sessions exist
      // it would write the session cookie to disk on every request. Log only
      // what is useful for tracing a request, and drop credentials outright.
      redact: {
        paths: [
          'req.headers.cookie',
          'req.headers.authorization',
          'res.headers["set-cookie"]',
        ],
        remove: true,
      },
      serializers: {
        req: requestLogFields,
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );

  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
