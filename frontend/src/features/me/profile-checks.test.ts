import { describe, expect, it } from 'vitest';
import { checkCrafts, checkProfile } from './profile-checks';

const FILLED = {
  firstName: 'Ana',
  lastName: 'Reyes',
  municipalitySlug: 'naval',
  subdomainSlugs: ['mural'],
  primarySubdomainSlug: 'mural',
};

describe('checkProfile', () => {
  it('reports every mistake at once', () => {
    const empty = { firstName: ' ', lastName: '', municipalitySlug: '', subdomainSlugs: [], primarySubdomainSlug: '' };
    expect(Object.keys(checkProfile(empty)).sort()).toEqual([
      'firstName',
      'lastName',
      'municipalitySlug',
      'subdomainSlugs',
    ]);
  });

  it('finds nothing wrong with a filled profile', () => {
    expect(checkProfile(FILLED)).toEqual({});
  });
});

describe('checkCrafts', () => {
  it('asks for the primary only once a craft is chosen', () => {
    expect(checkCrafts({ subdomainSlugs: ['mural'], primarySubdomainSlug: '' })).toEqual({
      primarySubdomainSlug: 'Choose your primary craft.',
    });
  });
});
