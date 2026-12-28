import type { MessageKey } from '@/i18n/catalogs/en';
import { pesoInputToCentavos } from '@/lib/money';

export interface PostingValues {
  title: string;
  domainSlug: string;
  subdomainSlug: string;
  municipalitySlug: string;
  budgetMin: string;
  budgetMax: string;
  /** Null when editing: a posting's length is set once. */
  expiresInDays: string | null;
}

/** The boxes that can show an error, by the names the page gives them. */
export const POSTING_BOXES = [
  'title',
  'domainSlug',
  'subdomainSlug',
  'municipalitySlug',
  'description',
  'budgetMin',
  'budgetMax',
  'expiresInDays',
] as const;

export type PostingBox = (typeof POSTING_BOXES)[number];

/** The server's name for a budget, as the box it is typed in. */
export function postingBox(path: string): string {
  return path.replace(/^(budgetMin|budgetMax)Centavos$/, '$1');
}

/** Every mistake to show before sending. The server holds the rules. */
export function checkPosting(form: PostingValues): Partial<Record<PostingBox, MessageKey>> {
  const min = pesoInputToCentavos(form.budgetMin);
  const max = pesoInputToCentavos(form.budgetMax);
  const days = Number(form.expiresInDays);

  return {
    ...(form.title.trim().length < 3 && { title: 'forms.titleShort' }),
    ...(!form.domainSlug && { domainSlug: 'forms.domain' }),
    ...(!form.subdomainSlug && { subdomainSlug: 'forms.subdomain' }),
    ...(!form.municipalitySlug && { municipalitySlug: 'forms.workMunicipality' }),
    ...(min != null && max != null && min > max && { budgetMax: 'forms.priceRange' }),
    ...(form.expiresInDays !== null &&
      (!Number.isInteger(days) || days < 1 || days > 60) && { expiresInDays: 'forms.runDays' }),
  };
}
