import { describe, expect, it } from 'vitest';
import {
  centavosToPesoInput,
  formatBudgetRange,
  formatPriceRange,
  groupPesoDigits,
  pesoInputToCentavos,
  pesoTyping,
} from './money';

describe('groupPesoDigits', () => {
  it('groups in threes as digits are typed', () => {
    expect(groupPesoDigits('1')).toBe('1');
    expect(groupPesoDigits('1000')).toBe('1,000');
    expect(groupPesoDigits('1000000')).toBe('1,000,000');
  });

  it('ignores anything that is not a digit', () => {
    expect(groupPesoDigits('1a0b0c0')).toBe('1,000');
    expect(groupPesoDigits('₱5,000')).toBe('5,000');
  });

  it('strips leading zeros without emptying the field', () => {
    expect(groupPesoDigits('007')).toBe('7');
    expect(groupPesoDigits('0')).toBe('0');
  });

  it('caps at the digit limit', () => {
    expect(groupPesoDigits('123456789')).toBe('1,234,567');
  });

  it('returns empty for empty', () => {
    expect(groupPesoDigits('')).toBe('');
    expect(groupPesoDigits('abc')).toBe('');
  });
});

describe('pesoInputToCentavos', () => {
  it('converts pesos to integer centavos', () => {
    expect(pesoInputToCentavos('10,000')).toBe(1_000_000);
    expect(pesoInputToCentavos('1')).toBe(100);
  });

  it('is undefined rather than zero for an empty field', () => {
    // Undefined means "not set" — zero would be a price of ₱0.
    expect(pesoInputToCentavos('')).toBeUndefined();
    expect(pesoInputToCentavos('0')).toBeUndefined();
  });

  it('always returns a whole number', () => {
    const value = pesoInputToCentavos('12,345');
    expect(Number.isInteger(value)).toBe(true);
  });
});

describe('a price typed with centavos (issue #130)', () => {
  /** What the box holds after each key, as PesoInput does it. */
  function typeInto(keys: string): string {
    return [...keys].reduce((shown, key) => pesoTyping(shown + key), '');
  }

  it('never counts the centavos as pesos', () => {
    expect(pesoInputToCentavos('1500.50')).toBe(150_000);
    expect(pesoInputToCentavos('1,500.50')).toBe(150_000);
    expect(pesoInputToCentavos('1500.')).toBe(150_000);
    expect(pesoInputToCentavos('.50')).toBeUndefined();
  });

  it('keeps the point on screen while typing, and drops it on leaving', () => {
    const shown = typeInto('1500.50');
    expect(shown).toBe('1,500.50');
    expect(pesoInputToCentavos(shown)).toBe(150_000);
    expect(groupPesoDigits(shown)).toBe('1,500');
  });

  it('leaves whole pesos as they were', () => {
    expect(typeInto('25000')).toBe('25,000');
    expect(pesoTyping('123456789')).toBe('1,234,567');
  });

  it('handles a second point, extra digits and a point on its own', () => {
    expect(pesoTyping('1500.5.0')).toBe('1,500.50');
    expect(pesoTyping('1500.505')).toBe('1,500.50');
    expect(pesoTyping('.')).toBe('.');
    expect(groupPesoDigits('.')).toBe('');
  });
});

describe('a peso round trip', () => {
  it('survives input -> centavos -> input', () => {
    for (const typed of ['1', '500', '1,000', '25,000', '1,000,000']) {
      const centavos = pesoInputToCentavos(typed);
      expect(centavosToPesoInput(centavos)).toBe(typed);
    }
  });

  it('shows an empty field for no price', () => {
    expect(centavosToPesoInput(null)).toBe('');
    expect(centavosToPesoInput(undefined)).toBe('');
  });
});

describe('formatBudgetRange', () => {
  it("says the budget was not given, rather than an offer's price on request", () => {
    expect(formatBudgetRange(null, null)).toBe('Budget not given');
    expect(formatBudgetRange(undefined, undefined)).toBe('Budget not given');
  });

  it('formats a budget like a price otherwise', () => {
    expect(formatBudgetRange(500_000, 1_500_000)).toBe('₱5,000 – ₱15,000');
    expect(formatBudgetRange(1_500_000, null)).toBe('From ₱15,000');
  });
});

describe('formatPriceRange', () => {
  it('says price on request when there is none', () => {
    expect(formatPriceRange(null, null)).toBe('Price on request');
  });

  it('says "From" when only a minimum is set', () => {
    expect(formatPriceRange(1_500_000, null)).toBe('From ₱15,000');
  });

  it('renders equal ends as one price', () => {
    expect(formatPriceRange(500_000, 500_000)).toBe('₱5,000');
  });

  it('renders a full range', () => {
    expect(formatPriceRange(500_000, 1_500_000)).toBe('₱5,000 – ₱15,000');
  });

  it('renders a maximum alone as a single price', () => {
    expect(formatPriceRange(null, 500_000)).toBe('₱5,000');
  });
});
