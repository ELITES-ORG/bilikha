import { afterEach, describe, expect, it, vi } from 'vitest';
import { endDateOf, todayAsDateInput } from './format';

describe('agreement dates (issue #130)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the start date as day one, as the server does', () => {
    expect(endDateOf('2026-12-28', 1)).toBe('2026-12-28');
    expect(endDateOf('2026-12-28', 7)).toBe('2027-01-03');
  });

  it('takes today from the Philippines, whatever the device is set to', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T20:30:00Z') });
    expect(todayAsDateInput()).toBe('2026-12-29');
  });
});
