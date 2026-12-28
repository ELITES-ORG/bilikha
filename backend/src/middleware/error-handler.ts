import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/http-error.js';
import { recordUnhandledError } from '../lib/error-reporting.js';
import { logger } from '../lib/logger.js';
import { isProduction } from '../config/env.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`No route matches ${req.method} ${req.originalUrl}`));
};

/**
 * A body Express could not read: broken JSON, too large, an unknown encoding.
 * `express.json()` throws these before any route runs. They are the sender's
 * mistake, so they must not look like a bug of ours. Every one of them carries
 * a `type` such as `entity.parse.failed`, and a 4xx status.
 */
function bodyError(err: unknown): AppError | null {
  if (!(err instanceof Error) || !('type' in err) || !('status' in err)) return null;
  const { type, status } = err;
  if (typeof type !== 'string' || typeof status !== 'number') return null;
  if (status < 400 || status > 499) return null;
  if (type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.');
  }
  return AppError.badRequest('The request could not be read.');
}

export const errorHandler: ErrorRequestHandler = (thrown, _req, res, _next) => {
  const err: unknown = bodyError(thrown) ?? thrown;

  // Reported after the response is sent, and only if it is a 5xx — an
  // AppError with a 5xx status is a failure too. See reportServerErrors.
  recordUnhandledError(res, err);

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request payload failed validation',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    // For anything that judges the response after it is sent — the login
    // limiter tells a declined ID apart from a wrong password by it.
    res.locals.errorCode = err.code;
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  logger.error({ err }, 'Unhandled error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProduction ? 'Something went wrong' : (err as Error)?.message ?? 'Unknown error',
    },
  });
};
