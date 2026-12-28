import { z } from 'zod';

/** Filipino names carry ñ, accents, hyphens, apostrophes and spaces — dela Cruz,
 *  Peña, D'Souza. An ASCII-only rule rejects real people. */
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}'\-. ]*$/u;

const nameField = (missing: string) =>
  z
    .string({ message: missing })
    .trim()
    .min(1, missing)
    .max(80, 'Use 80 characters or fewer.')
    .regex(NAME_PATTERN, 'Use letters, spaces, hyphens and apostrophes only.');

export const firstNameField = nameField('Enter your first name.');
export const lastNameField = nameField('Enter your last name.');

export const optionalNameField = z
  .string()
  .trim()
  .max(80, 'Use 80 characters or fewer.')
  .regex(NAME_PATTERN, 'Use letters, spaces, hyphens and apostrophes only.')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const suffixField = z
  .string()
  .trim()
  .max(12, 'Use 12 characters or fewer.')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const usernameField = z
  .string({ message: 'Choose a username.' })
  .trim()
  .min(1, 'Choose a username.')
  .min(3, 'Use at least 3 characters.')
  .max(30, 'Use 30 characters or fewer.')
  .regex(
    /^[a-zA-Z0-9](?:[a-zA-Z0-9._]*[a-zA-Z0-9])?$/,
    'Use letters, numbers, dots and underscores only. Start and end with a letter or number.',
  )
  .refine((value) => !value.includes('..') && !value.includes('__'), {
    message: 'Do not repeat dots or underscores.',
  });

/** Length beats composition rules — NIST SP 800-63B. No forced symbol classes. */
export const passwordField = z
  .string({ message: 'Choose a password.' })
  .min(1, 'Choose a password.')
  .min(10, 'Use at least 10 characters.')
  .max(128, 'Use 128 characters or fewer.');

export const registerSchema = z
  .object({
    firstName: firstNameField,
    middleName: optionalNameField,
    lastName: lastNameField,
    suffix: suffixField,
    username: usernameField,
    email: z
      .string({ message: 'Enter your email address.' })
      .trim()
      .toLowerCase()
      .min(1, 'Enter your email address.')
      .email('Enter a valid email address.')
      .max(254, 'Use 254 characters or fewer.'),
    phone: z
      .string({ message: 'Enter your phone number.' })
      .trim()
      .min(1, 'Enter your phone number.'),
    birthDate: z.coerce.date({ message: 'Enter your date of birth.' }),
    municipalitySlug: z
      .string({ message: 'Select a municipality.' })
      .trim()
      .min(1, 'Select a municipality.'),
    barangaySlug: z
      .string({ message: 'Select a barangay.' })
      .trim()
      .min(1, 'Select a barangay.'),
    password: passwordField,
    confirmPassword: z.string({ message: 'Type your password again.' }),
    privacyConsent: z.literal(true, { message: 'You must accept the privacy notice.' }),
    termsAccepted: z.literal(true, { message: 'You must accept the terms.' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
  })
  .refine((data) => !data.password.toLowerCase().includes(data.username.toLowerCase()), {
    path: ['password'],
    message: 'Your password must not contain your username.',
  })
  .refine(
    (data) => {
      const age = (Date.now() - data.birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      return age >= 18 && age < 120;
    },
    { path: ['birthDate'], message: 'You must be at least 18 years old to register.' },
  );

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
});

/**
 * An appeal against a *not from Biliran* decline (plan 0053 Step 4.2). A
 * declined account cannot sign in, so it proves itself with its credentials,
 * exactly as sign-in does.
 */
export const idAppealSchema = loginSchema.extend({
  message: z
    .string()
    .trim()
    .min(20, 'Say a little more: at least 20 characters')
    .max(1000, 'Keep the appeal under 1000 characters'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
