import { afterEach, describe, expect, it, vi } from 'vitest';
import { issueAgreementSchema } from './agreements.schema.js';
import { endDateOf } from './agreements.service.js';

function parse(startDate: string) {
  return issueAgreementSchema.safeParse({
    packageTitle: 'Wedding coverage',
    startDate,
    durationDays: 1,
    lineItems: [{ description: 'Coverage', priceCentavos: 100_000 }],
  });
}

describe('when an agreement may start (issue #130)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('refuses a day before today, and says so on the date', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T04:00:00Z') });

    const past = parse('2026-12-27');
    expect(past.success).toBe(false);
    expect(past.error?.issues[0]?.path).toEqual(['startDate']);
    expect(past.error?.issues[0]?.message).toBe('Choose today or a later date.');

    expect(parse('2026-12-28').success).toBe(true);
    expect(parse('2026-12-29').success).toBe(true);
  });

  it('counts today in the Philippines, not in UTC', () => {
    // 4:30 in the morning on the 29th in Naval, still the 28th in UTC.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T20:30:00Z') });

    expect(parse('2026-12-28').success).toBe(false);
    expect(parse('2026-12-29').success).toBe(true);
  });
});

describe('when an agreement ends', () => {
  it('counts the start date as day one', () => {
    expect(endDateOf('2026-12-28', 1)).toBe('2026-12-28');
    expect(endDateOf('2026-12-28', 7)).toBe('2027-01-03');
  });
});
