import { describe, expect, it } from 'vitest';
import { addToast, leavePage, type ToastItem } from './toast-list';

const toast = (id: number, owner: string, tone: ToastItem['tone']): ToastItem => ({
  id,
  owner,
  tone,
  message: `toast ${id}`,
});
const ids = (toasts: ToastItem[]) => toasts.map((item) => item.id);

describe('addToast', () => {
  it('replaces the finished toasts of the same form', () => {
    const before = [toast(1, 'form', 'error'), toast(2, 'upload', 'error')];
    expect(ids(addToast(before, toast(3, 'form', 'success')))).toEqual([2, 3]);
  });

  it('leaves work in progress, which settles by itself', () => {
    expect(ids(addToast([toast(1, 'form', 'pending')], toast(2, 'form', 'error')))).toEqual([1, 2]);
  });
});

describe('leavePage', () => {
  it('closes errors and keeps what confirms the work', () => {
    const before = [toast(1, 'a', 'error'), toast(2, 'b', 'success'), toast(3, 'c', 'pending')];
    expect(ids(leavePage(before))).toEqual([2, 3]);
  });

  it('changes nothing when there is no error', () => {
    const before = [toast(1, 'a', 'success')];
    expect(leavePage(before)).toBe(before);
  });
});
