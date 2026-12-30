import type { AuthUser } from './types';

/** Where RequireAuth sends an account whose password an administrator reset. */
export const CHANGE_PASSWORD_PATH = '/change-password';

/**
 * Where a signed-in page must send this account first, or null to render it.
 *
 * Only a forced password change claims the whole app (ADR 0051), and it never
 * redirects from its own page. An ID does not: it is asked for where it is
 * needed (ADR 0065).
 */
export function guardRedirect(user: AuthUser, pathname: string): string | null {
  return user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH ? CHANGE_PASSWORD_PATH : null;
}
