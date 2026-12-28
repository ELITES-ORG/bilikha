import { createContext, useContext, useId, useMemo } from 'react';

/**
 * Split from Toast.tsx so that file exports only components, which is what
 * keeps fast refresh working — the same reason button-styles.ts is separate
 * from Button.tsx.
 */
export type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  /**
   * Shows a pending toast, then turns it into a success or an error when the
   * work settles. One call site covers all three states, which is what keeps
   * them from drifting apart. Re-throws, so callers can still handle failure.
   */
  run: <T>(
    pendingMessage: string,
    work: () => Promise<T>,
    options?: {
      /** May depend on what the work returned, for wording that fits it. */
      success?: string | ((result: T) => string);
      /** `null` closes the toast: the form already says it beside a box. */
      error?: (error: unknown) => string | null;
    },
  ) => Promise<T>;
};

export type ToastHost = {
  /** The toasts of one component, which replace each other. */
  forOwner: (owner: string) => ToastApi;
  /** Closes the errors of the page being left. */
  leavePage: () => void;
};

export const ToastContext = createContext<ToastHost | null>(null);

export function useToastHost(): ToastHost {
  const host = useContext(ToastContext);
  if (!host) throw new Error('useToast must be used inside a <ToastProvider>');
  return host;
}

export function useToast(): ToastApi {
  const host = useToastHost();
  const owner = useId();
  return useMemo(() => host.forOwner(owner), [host, owner]);
}
