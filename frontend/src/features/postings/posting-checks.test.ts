import { describe, expect, it } from 'vitest';
import { checkPosting, postingBox, type PostingValues } from './posting-checks';

const FILLED: PostingValues = {
  title: 'Mural for a cafe',
  domainSlug: 'visual-arts',
  subdomainSlug: 'mural',
  municipalitySlug: 'naval',
  budgetMin: '',
  budgetMax: '',
  expiresInDays: '30',
};

describe('checkPosting', () => {
  it('reports every mistake at once', () => {
    expect(
      checkPosting({
        title: 'ab',
        domainSlug: '',
        subdomainSlug: '',
        municipalitySlug: '',
        budgetMin: '500',
        budgetMax: '100',
        expiresInDays: '',
      }),
    ).toEqual({
      title: 'forms.titleShort',
      domainSlug: 'forms.domain',
      subdomainSlug: 'forms.subdomain',
      municipalitySlug: 'forms.workMunicipality',
      budgetMax: 'forms.priceRange',
      expiresInDays: 'forms.runDays',
    });
  });

  it('accepts a filled form, the same price twice, and the ends of the range of days', () => {
    expect(checkPosting(FILLED)).toEqual({});
    expect(checkPosting({ ...FILLED, budgetMin: '500', budgetMax: '500' })).toEqual({});
    expect(checkPosting({ ...FILLED, expiresInDays: '1' })).toEqual({});
    expect(checkPosting({ ...FILLED, expiresInDays: '60' })).toEqual({});
  });

  it('refuses 0, 61 and part of a day, and asks nothing about days when editing', () => {
    for (const expiresInDays of ['0', '61', '1.5']) {
      expect(checkPosting({ ...FILLED, expiresInDays })).toEqual({ expiresInDays: 'forms.runDays' });
    }
    expect(checkPosting({ ...FILLED, expiresInDays: null })).toEqual({});
  });
});

describe('postingBox', () => {
  it("turns the server's budget names into the boxes", () => {
    expect(['budgetMinCentavos', 'budgetMaxCentavos', 'title'].map(postingBox)).toEqual([
      'budgetMin',
      'budgetMax',
      'title',
    ]);
  });
});
