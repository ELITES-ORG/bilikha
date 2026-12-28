import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { registerSchema } from './auth/auth.schema.js';
import { offerBodySchema } from './offers/offers.schema.js';
import { postingBodySchema } from './postings/postings.schema.js';

/** The message each box would show, the first one per box. */
function messages(schema: ZodType, body: unknown): Record<string, string> {
  const result = schema.safeParse(body);
  const map: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) map[issue.path.join('.')] ??= issue.message;
  return map;
}

const RANGE = 'The highest price must be the same as the lowest, or more.';

/**
 * A person reads these beside a box (issue #132), so none may be the validation
 * library's own wording, such as "Too small: expected string".
 */
describe('what the server says is wrong with a form', () => {
  it('names every empty registration box in a sentence', () => {
    const empty = messages(registerSchema, {});
    expect(empty).toMatchObject({
      firstName: 'Enter your first name.',
      lastName: 'Enter your last name.',
      username: 'Choose a username.',
      password: 'Choose a password.',
      email: 'Enter your email address.',
      phone: 'Enter your phone number.',
      birthDate: 'Enter your date of birth.',
      municipalitySlug: 'Select a municipality.',
      barangaySlug: 'Select a barangay.',
      privacyConsent: 'You must accept the privacy notice.',
      termsAccepted: 'You must accept the terms.',
    });
    expect(messages(registerSchema, { firstName: '', username: '', password: '' })).toMatchObject({
      firstName: 'Enter your first name.',
      username: 'Choose a username.',
      password: 'Choose a password.',
    });
  });

  it.each([
    ['an offer', offerBodySchema, { title: 'ab', subdomainSlug: '' }],
    ['a posting', postingBodySchema, { title: 'ab', subdomainSlug: '', municipalitySlug: '' }],
  ])('asks for a title and a sub-domain on %s', (_name, schema, body) => {
    const expected = {
      title: 'Give it a title of at least 3 characters.',
      subdomainSlug: 'Choose a sub-domain.',
    };
    expect(messages(schema, body)).toMatchObject(expected);
    expect(messages(schema, {})).toMatchObject(expected);
  });

  it('explains a price range that runs backwards', () => {
    const offer = { title: 'Mural', subdomainSlug: 'mural', priceMinCentavos: 200, priceMaxCentavos: 100 };
    expect(messages(offerBodySchema, offer)).toEqual({ priceMaxCentavos: RANGE });
    const posting = {
      title: 'Mural',
      subdomainSlug: 'mural',
      municipalitySlug: 'naval',
      budgetMinCentavos: 200,
      budgetMaxCentavos: 100,
    };
    expect(messages(postingBodySchema, posting)).toEqual({ budgetMaxCentavos: RANGE });
  });

  it.each([0, 61, 1.5])('says how long a posting may run when asked for %s days', (expiresInDays) => {
    const posting = { title: 'Mural', subdomainSlug: 'mural', municipalitySlug: 'naval', expiresInDays };
    expect(messages(postingBodySchema, posting)).toEqual({
      expiresInDays: 'Choose between 1 and 60 days.',
    });
  });
});
