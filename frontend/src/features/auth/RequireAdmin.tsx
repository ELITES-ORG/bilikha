import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { RouteFallback } from '@/components/RouteFallback';
import { useCurrentUser } from './api';

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { data: user, isPending, isPlaceholderData } = useCurrentUser();

  /**
   * Deliberately stricter than `RequireAuth`.
   *
   * `useCurrentUser` seeds itself from a device-local hint so the app can paint
   * before the server answers, and for ordinary pages that is fine — a wrong
   * hint costs a redirect once the truth lands, and the server authorises every
   * request regardless. Admin is different: the hint is editable by whoever
   * holds the phone, and rendering the moderation shell on the strength of it
   * would show the shape of the admin tools to somebody who cannot use them.
   *
   * So this one waits for an answer that came from the server, never the hint.
   * One already received in this visit counts: no new request is sent while it
   * is fresh, so waiting for another one never ended (#154). Admins are a
   * handful of people who visit rarely; a second of waiting costs them nothing.
   * The wait is a plain page, not the admin skeleton, for the same reason.
   */
  if (isPending || isPlaceholderData) {
    return <RouteFallback generic slowAfterMs={8000} />;
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
