import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatTimeLeft } from './posting-time';

const HOUR = 60 * 60 * 1000;
const NOW = new Date('2026-12-28T04:00:00Z');

function inHours(hours: number): string {
  return new Date(NOW.getTime() + hours * HOUR).toISOString();
}

describe('formatTimeLeft', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('rounds up to whole days while a day or more is left', () => {
    expect(formatTimeLeft(inHours(7 * 24))).toBe('7d left');
    expect(formatTimeLeft(inHours(6 * 24 + 23))).toBe('7d left');
    expect(formatTimeLeft(inHours(25))).toBe('2d left');
    expect(formatTimeLeft(inHours(24))).toBe('1d left');
  });

  it('still counts hours, then minutes, on the last day', () => {
    expect(formatTimeLeft(inHours(23.5))).toBe('23h left');
    expect(formatTimeLeft(inHours(0.5))).toBe('30m left');
    expect(formatTimeLeft(inHours(0))).toBe('Expired');
  });
});
