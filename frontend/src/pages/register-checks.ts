export interface RegisterValues {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
  confirmPassword: string;
  email: string;
  phone: string;
  birthDate: string;
  municipalitySlug: string;
  barangaySlug: string;
  privacyConsent: boolean;
  termsAccepted: boolean;
}

/**
 * What is wrong before anything is sent, one problem per box, as the last part
 * of its key in the registration catalogue. The server holds the rules; this
 * only saves a trip on a slow connection, and lets every empty box be shown at
 * once.
 */
export function checkRegistration(form: RegisterValues) {
  return {
    ...(!form.firstName.trim() && { firstName: 'firstNameRequired' as const }),
    ...(!form.lastName.trim() && { lastName: 'lastNameRequired' as const }),
    ...(form.username.trim().length < 3 && {
      username: form.username.trim() ? ('usernameShort' as const) : ('usernameRequired' as const),
    }),
    ...(form.password.length < 10 && {
      password: form.password ? ('passwordShort' as const) : ('passwordRequired' as const),
    }),
    ...((!form.confirmPassword || form.confirmPassword !== form.password) && {
      confirmPassword: form.confirmPassword
        ? ('confirmMismatch' as const)
        : ('confirmRequired' as const),
    }),
    ...(!form.email.trim() && { email: 'emailRequired' as const }),
    ...(!form.phone.trim() && { phone: 'phoneRequired' as const }),
    ...(!form.birthDate && { birthDate: 'birthDateRequired' as const }),
    ...(!form.municipalitySlug && { municipalitySlug: 'municipalityRequired' as const }),
    ...(!form.barangaySlug && { barangaySlug: 'barangayRequired' as const }),
    ...(!form.privacyConsent && { privacyConsent: 'privacyRequired' as const }),
    ...(!form.termsAccepted && { termsAccepted: 'termsRequired' as const }),
  };
}
