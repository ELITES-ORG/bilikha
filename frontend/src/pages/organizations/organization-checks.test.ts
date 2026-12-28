import { describe, expect, it } from 'vitest';
import { checkOrganization } from './organization-checks';

const EMPTY = { name: 'A', bio: '', municipalitySlug: '', subdomainSlugs: [], primarySubdomainSlug: '' };

describe('checkOrganization', () => {
  it('reports every mistake at once', () => {
    expect(checkOrganization(EMPTY, true)).toEqual({
      name: 'organizations.fields.nameRequired',
      municipalitySlug: 'organizations.fields.municipalityRequired',
      subdomainSlugs: 'organizations.fields.craftsRequired',
    });
  });

  it('says nothing about the crafts to someone who cannot set them', () => {
    expect(checkOrganization({ ...EMPTY, name: 'Hulagway', municipalitySlug: 'naval' }, false)).toEqual({});
  });
});
