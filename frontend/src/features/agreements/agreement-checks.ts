import type { FieldErrors } from '@/lib/form-errors';
import { pesoInputToCentavos } from '@/lib/money';
import { todayAsDateInput } from './format';

export interface LineDraft {
  key: number;
  description: string;
  price: string;
}

export interface AgreementValues {
  packageTitle: string;
  startDate: string;
  durationDays: string;
  lines: LineDraft[];
}

/** The boxes of one service, named by its key so removing another keeps them. */
export const serviceBox = (key: number) => `line-${key}`;
export const priceBox = (key: number) => `price-${key}`;

/**
 * Every mistake to show before sending. The server holds the rules.
 *
 * A service with a price but no description is reported, never dropped: a
 * priced service the creative typed must not vanish from what they send. With
 * no service at all, the first one is where to start.
 */
export function checkAgreement(form: AgreementValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.packageTitle.trim()) errors.packageTitle = 'Give the package a title.';

  const unnamed = form.lines.filter((line) => !line.description.trim());
  const priced = unnamed.filter((line) => pesoInputToCentavos(line.price) !== undefined);
  const missing = unnamed.length === form.lines.length && priced.length === 0 ? form.lines.slice(0, 1) : priced;
  for (const line of missing) errors[serviceBox(line.key)] = 'Say what this service covers.';

  if (!form.startDate) errors.startDate = 'Say when the work starts.';
  else if (form.startDate < todayAsDateInput()) errors.startDate = 'Choose today or a later date.';

  const days = Number(form.durationDays);
  if (!Number.isInteger(days) || days < 1) errors.durationDays = 'Duration is at least one day.';
  else if (days > 3650) errors.durationDays = 'Duration is at most 3,650 days.';
  return errors;
}

/** `lineItems.1.description` is the second service that was sent, by its key. */
export function agreementBox(path: string, sent: LineDraft[]): string {
  const [list, index, box] = path.split('.');
  const line = list === 'lineItems' ? sent[Number(index)] : undefined;
  if (!line) return path;
  return box === 'priceCentavos' ? priceBox(line.key) : serviceBox(line.key);
}
