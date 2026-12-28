export type ToastTone = 'pending' | 'success' | 'error';

export type ToastItem = {
  id: number;
  /** The component that raised it: one form, one uploader. */
  owner: string;
  tone: ToastTone;
  message: string;
};

/**
 * A new toast takes the place of the finished ones from the same component, so
 * an old error never stays beside "Posting published". Work still in progress
 * stays: it settles by itself.
 */
export function addToast(toasts: ToastItem[], next: ToastItem): ToastItem[] {
  return [...toasts.filter((toast) => toast.owner !== next.owner || toast.tone === 'pending'), next];
}

/** On leaving a page its errors go. A success stays to confirm what led away. */
export function leavePage(toasts: ToastItem[]): ToastItem[] {
  const kept = toasts.filter((toast) => toast.tone !== 'error');
  return kept.length === toasts.length ? toasts : kept;
}
