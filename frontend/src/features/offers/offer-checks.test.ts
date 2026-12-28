import { describe, expect, it } from 'vitest';
import { checkOffer, offerBox, type OfferValues } from './offer-checks';

const FILLED: OfferValues = {
  title: 'Wedding photos',
  subdomainSlug: 'photography',
  description: '',
  priceFrom: '',
  priceTo: '',
};

describe('checkOffer', () => {
  it('reports every mistake at once', () => {
    expect(
      checkOffer({ title: ' a ', subdomainSlug: '', description: '', priceFrom: '500', priceTo: '100' }),
    ).toEqual({
      title: 'forms.titleShort',
      subdomainSlug: 'forms.subdomain',
      priceTo: 'forms.priceRange',
    });
  });

  it('accepts no price, one price, and the same price twice', () => {
    expect(checkOffer(FILLED)).toEqual({});
    expect(checkOffer({ ...FILLED, priceFrom: '500' })).toEqual({});
    expect(checkOffer({ ...FILLED, priceFrom: '500', priceTo: '500' })).toEqual({});
  });
});

describe('offerBox', () => {
  it("turns the server's price names into the boxes", () => {
    expect(['priceMinCentavos', 'priceMaxCentavos', 'title'].map(offerBox)).toEqual([
      'priceFrom',
      'priceTo',
      'title',
    ]);
  });
});
