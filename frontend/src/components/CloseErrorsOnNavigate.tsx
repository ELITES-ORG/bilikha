import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useToastHost } from '@/components/ui';

/**
 * An error toast is about the page it appeared on, so it closes when the
 * person leaves. The toasts themselves live outside the router, so this sits
 * inside it and tells them. Renders nothing.
 */
export function CloseErrorsOnNavigate() {
  const { pathname } = useLocation();
  const { leavePage } = useToastHost();

  useEffect(() => leavePage, [pathname, leavePage]);

  return null;
}
