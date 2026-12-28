import type { AuthUser } from '@/features/auth/types';
import { showVerifiedNotice } from './status';

/** What an account can be told at the top of a page. One at a time. */
export type AccountNotice =
  | 'id_declined'
  | 'id_needed'
  | 'profile_declined'
  | 'id_review'
  | 'profile_review'
  | 'profile_draft'
  | 'id_verified';

/**
 * The one notice this account sees, or null (issue #131). `VerificationBanner`
 * shows the `id_` ones and `RegistrationStatusBanner` the `profile_` ones; both
 * ask here, so they cannot both speak.
 *
 * The order is what needs the person first: what they must fix, then what they
 * are waiting for, then good news.
 */
export function accountNotice(
  user: AuthUser | null | undefined,
  verifiedSeen: string | null,
  now: Date = new Date(),
): AccountNotice | null {
  if (!user) return null;
  const id = user.idVerification;

  if (id?.status === 'declined_retry') return 'id_declined';
  if (id?.status === 'pending' && !id.submitted) return 'id_needed';
  if (user.profileStatus === 'suspended') return 'profile_declined';
  if (id?.status === 'pending') return 'id_review';
  if (user.profileStatus === 'pending_review') return 'profile_review';
  if (user.profileStatus === 'draft') return 'profile_draft';
  if (showVerifiedNotice(user, verifiedSeen, now)) return 'id_verified';
  return null;
}
