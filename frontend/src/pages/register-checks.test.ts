import { describe, expect, it } from 'vitest';
import { checkRegistration, type RegisterValues } from './register-checks';

const EMPTY: RegisterValues = {
  firstName: '',
  lastName: '',
  username: '',
  password: '',
  confirmPassword: '',
  email: '',
  phone: '',
  birthDate: '',
  municipalitySlug: '',
  barangaySlug: '',
  privacyConsent: false,
  termsAccepted: false,
};
const FILLED: RegisterValues = {
  firstName: 'Ana',
  lastName: 'Reyes',
  username: 'ana.reyes',
  password: 'a-long-password',
  confirmPassword: 'a-long-password',
  email: 'ana@example.test',
  phone: '09170000000',
  birthDate: '1995-01-01',
  municipalitySlug: 'naval',
  barangaySlug: 'atipolo',
  privacyConsent: true,
  termsAccepted: true,
};

describe('checkRegistration', () => {
  it('reports every empty box at once', () => {
    expect(Object.keys(checkRegistration(EMPTY)).sort()).toEqual(Object.keys(EMPTY).sort());
  });

  it('finds nothing wrong with a filled form', () => {
    expect(checkRegistration(FILLED)).toEqual({});
  });

  it('tells too short and not matching apart from empty', () => {
    expect(
      checkRegistration({ ...FILLED, username: 'an', password: 'short', confirmPassword: 'other' }),
    ).toEqual({
      username: 'usernameShort',
      password: 'passwordShort',
      confirmPassword: 'confirmMismatch',
    });
  });
});
