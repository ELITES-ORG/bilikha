import { useCurrentUser } from '@/features/auth/api';
import { idStanding, type IdStanding } from './status';

/**
 * Where the signed-in account stands on its ID, and whether that keeps it from
 * a work agreement or a job post (ADR 0065). The server refuses those anyway;
 * this lets a screen say so before the button is pressed.
 *
 * The device's remembered session is not an answer: until the server has
 * spoken, nothing is said, so a verified person never sees the note flash by.
 */
export function useIdStanding(): { standing: IdStanding | null; blocked: boolean } {
  const { data: user, isPlaceholderData } = useCurrentUser();
  const standing = isPlaceholderData ? null : idStanding(user);
  return { standing, blocked: standing !== null && standing !== 'verified' };
}
