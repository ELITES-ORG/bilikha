import type { MessageKey } from '@/i18n/catalogs/en';
import type { OrganizationFormState } from './OrganizationFields';

export const ORGANIZATION_BOXES = [
  'name',
  'bio',
  'municipalitySlug',
  'subdomainSlugs',
  'primarySubdomainSlug',
] as const;

/**
 * Every mistake to show before sending. The server holds the rules. Only the
 * founder sets the crafts, so nobody else is told about them (ADR 0054).
 */
export function checkOrganization(
  form: OrganizationFormState,
  withCrafts: boolean,
): Partial<Record<(typeof ORGANIZATION_BOXES)[number], MessageKey>> {
  return {
    ...(form.name.trim().length < 2 && { name: 'organizations.fields.nameRequired' }),
    ...(!form.municipalitySlug && {
      municipalitySlug: 'organizations.fields.municipalityRequired',
    }),
    ...(withCrafts &&
      !form.primarySubdomainSlug && { subdomainSlugs: 'organizations.fields.craftsRequired' }),
  };
}
