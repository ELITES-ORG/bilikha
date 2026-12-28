import { z } from 'zod';

const RUN_DAYS = 'Choose between 1 and 60 days.';

const budgetField = z
  .number({ message: 'Enter an amount in pesos.' })
  .int('Enter an amount in pesos.')
  .positive('Enter an amount above zero.')
  .max(100_000_000, 'Enter ₱1,000,000 or less.');

const postingFields = {
  title: z
    .string({ message: 'Give it a title of at least 3 characters.' })
    .trim()
    .min(3, 'Give it a title of at least 3 characters.')
    .max(80, 'Use 80 characters or fewer.'),
  subdomainSlug: z
    .string({ message: 'Choose a sub-domain.' })
    .trim()
    .min(1, 'Choose a sub-domain.'),
  municipalitySlug: z
    .string({ message: 'Choose the municipality where the work is.' })
    .trim()
    .min(1, 'Choose the municipality where the work is.'),
  description: z.string().trim().max(2000, 'Use 2,000 characters or fewer.').optional()
    .or(z.literal('').transform(() => undefined)),
  budgetMinCentavos: budgetField.optional(),
  budgetMaxCentavos: budgetField.optional(),
  expiresInDays: z.number({ message: RUN_DAYS }).int(RUN_DAYS).min(1, RUN_DAYS).max(60, RUN_DAYS).default(30),
};

const validBudgetRange = (data: {
  budgetMinCentavos?: number | null;
  budgetMaxCentavos?: number | null;
}) => data.budgetMinCentavos == null
  || data.budgetMaxCentavos == null
  || data.budgetMinCentavos <= data.budgetMaxCentavos;

export const postingBodySchema = z
  .object(postingFields)
  .refine(validBudgetRange, {
    path: ['budgetMaxCentavos'],
    message: 'The highest price must be the same as the lowest, or more.',
  });

const patchDescription = z
  .string()
  .trim()
  .max(2000, 'Use 2,000 characters or fewer.')
  .nullable()
  .optional()
  .transform((value) => (value === '' ? null : value));

export const patchPostingBodySchema = z
  .object({
    title: postingFields.title.optional(),
    subdomainSlug: postingFields.subdomainSlug.optional(),
    municipalitySlug: postingFields.municipalitySlug.optional(),
    description: patchDescription,
    budgetMinCentavos: postingFields.budgetMinCentavos.nullable(),
    budgetMaxCentavos: postingFields.budgetMaxCentavos.nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' })
  .refine(validBudgetRange, {
    path: ['budgetMaxCentavos'],
    message: 'The highest price must be the same as the lowest, or more.',
  });

export const postingIdSchema = z.string().uuid('Invalid posting id');

export const listPostingsQuerySchema = z.object({
  domain: z.string().trim().min(1).optional(),
  subdomain: z.string().trim().min(1).optional(),
  municipality: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type PostingBody = z.infer<typeof postingBodySchema>;
export type PatchPostingBody = z.infer<typeof patchPostingBodySchema>;
export type ListPostingsQuery = z.infer<typeof listPostingsQuerySchema>;
