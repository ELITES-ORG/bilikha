import type { MessageKey } from '@/i18n/catalogs/en';
import { pesoInputToCentavos } from '@/lib/money';

export interface OfferValues {
  title: string;
  subdomainSlug: string;
  description: string;
  priceFrom: string;
  priceTo: string;
}

/** The boxes that can show an error, by the names the editor gives them. */
export const OFFER_BOXES = ['title', 'subdomainSlug', 'description', 'priceFrom', 'priceTo'] as const;

/** The server's name for a price, as the box it is typed in. */
export function offerBox(path: string): string {
  if (path === 'priceMinCentavos') return 'priceFrom';
  if (path === 'priceMaxCentavos') return 'priceTo';
  return path;
}

/** Every mistake to show before sending. The server holds the rules. */
export function checkOffer(
  form: OfferValues,
): Partial<Record<(typeof OFFER_BOXES)[number], MessageKey>> {
  const min = pesoInputToCentavos(form.priceFrom);
  const max = pesoInputToCentavos(form.priceTo);

  return {
    ...(form.title.trim().length < 3 && { title: 'forms.titleShort' }),
    ...(!form.subdomainSlug && { subdomainSlug: 'forms.subdomain' }),
    ...(min != null && max != null && min > max && { priceTo: 'forms.priceRange' }),
  };
}
