import type { FieldErrors } from '@/lib/form-errors';

interface CraftValues {
  subdomainSlugs: string[];
  primarySubdomainSlug: string;
}

interface PersonValues {
  firstName: string;
  lastName: string;
  municipalitySlug: string;
}

/** The boxes of `ProfileCraftFields` without the location. */
export const CRAFT_BOXES = [
  'displayName',
  'bio',
  'subdomainSlugs',
  'primarySubdomainSlug',
  'contactPreference',
] as const;

export const PROFILE_BOXES = [
  'firstName',
  'middleName',
  'lastName',
  'suffix',
  ...CRAFT_BOXES,
  'municipalitySlug',
  'barangaySlug',
] as const;

/** Every mistake in the crafts to show before sending. The server holds the rules. */
export function checkCrafts(form: CraftValues): FieldErrors {
  if (form.subdomainSlugs.length === 0) {
    return { subdomainSlugs: 'Choose at least one sub-domain.' };
  }
  return form.primarySubdomainSlug ? {} : { primarySubdomainSlug: 'Choose your primary craft.' };
}

/** The same for the whole profile, once a person has one. */
export function checkProfile(form: CraftValues & PersonValues): FieldErrors {
  return {
    ...(!form.firstName.trim() && { firstName: 'Enter your first name.' }),
    ...(!form.lastName.trim() && { lastName: 'Enter your last name.' }),
    ...checkCrafts(form),
    ...(!form.municipalitySlug && { municipalitySlug: 'Select a municipality.' }),
  };
}
