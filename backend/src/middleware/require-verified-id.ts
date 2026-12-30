import type { RequestHandler } from 'express';
import { AppError } from '../lib/http-error.js';
import { latestIdVerification } from '../modules/verification/verification.service.js';

/**
 * For the few actions that need a verified ID (ADR 0065): sending or accepting
 * a work agreement, and posting or editing a job. A creative's page going public
 * needs one too, which `moderate` checks when it is approved. Goes after `requireAuth`, and
 * before any rate limiter, so being told to add an ID uses up no attempts.
 *
 * Read from the database on every request, as `requireAuth` reads the account:
 * a decision that changes takes effect at once.
 */
export const requireVerifiedId: RequestHandler = (req, _res, next) => {
  void (async () => {
    try {
      const latest = await latestIdVerification(req.session.userId!);
      if (latest?.status !== 'verified') {
        next(new AppError(403, 'ID_REQUIRED', 'This needs a verified ID. Add a photo of your ID first.'));
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  })();
};
