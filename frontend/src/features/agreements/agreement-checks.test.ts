import { describe, expect, it } from 'vitest';
import { agreementBox, checkAgreement } from './agreement-checks';
import { todayAsDateInput } from './format';

const FILLED = {
  packageTitle: 'Wedding package',
  startDate: todayAsDateInput(),
  durationDays: '7',
  lines: [{ key: 4, description: 'Photos', price: '500' }],
};

describe('checkAgreement', () => {
  it('reports every mistake at once', () => {
    const errors = checkAgreement({
      packageTitle: ' ',
      startDate: '',
      durationDays: '0',
      lines: [{ key: 4, description: '', price: '' }],
    });
    expect(Object.keys(errors).sort()).toEqual(['durationDays', 'line-4', 'packageTitle', 'startDate']);
  });

  it('accepts a filled agreement, with an empty extra line', () => {
    expect(checkAgreement(FILLED)).toEqual({});
    const lines = [...FILLED.lines, { key: 5, description: '', price: '' }];
    expect(checkAgreement({ ...FILLED, lines })).toEqual({});
  });

  it('never drops a price without a description', () => {
    const lines = [...FILLED.lines, { key: 5, description: '', price: '100' }];
    expect(checkAgreement({ ...FILLED, lines })).toEqual({ 'line-5': 'Say what this service covers.' });
  });

  it('refuses a day that has passed and a length over the limit', () => {
    const errors = checkAgreement({ ...FILLED, startDate: '2020-01-01', durationDays: '3651' });
    expect(Object.keys(errors).sort()).toEqual(['durationDays', 'startDate']);
  });
});

describe('agreementBox', () => {
  const sent = [
    { key: 4, description: 'Photos', price: '' },
    { key: 9, description: 'Album', price: '' },
  ];

  it("finds the service by its place in what was sent", () => {
    expect(agreementBox('lineItems.1.description', sent)).toBe('line-9');
    expect(agreementBox('lineItems.0.priceCentavos', sent)).toBe('price-4');
    expect(agreementBox('packageTitle', sent)).toBe('packageTitle');
  });
});
