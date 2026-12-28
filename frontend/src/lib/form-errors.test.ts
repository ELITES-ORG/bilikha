import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/catalogs/en';
import { toApiError } from './api-client';
import { readFormProblem, toFieldErrors, withoutField } from './form-errors';

function refused(status: number, error: object): AxiosError {
  const response = {
    status,
    data: { error },
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  } as AxiosResponse;
  return new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, response);
}

const invalid = (...details: { path: string; message: string }[]) =>
  refused(400, {
    code: 'VALIDATION_ERROR',
    message: 'The request payload failed validation',
    details,
  });

describe('toFieldErrors', () => {
  const error = invalid(
    { path: 'title', message: 'Give it a title.' },
    { path: 'title', message: 'A second thing.' },
  );

  it('keeps the first message per box', () => {
    expect(toFieldErrors(error)).toEqual({ title: 'Give it a title.' });
  });

  it('reads the ApiError a feature may have turned it into', () => {
    expect(toFieldErrors(toApiError(error))).toEqual({ title: 'Give it a title.' });
  });

  it('reads a refusal that names one field', () => {
    const taken = refused(409, {
      code: 'CONFLICT',
      message: 'That username is taken.',
      details: { field: 'username' },
    });
    expect(toFieldErrors(taken)).toEqual({ username: 'That username is taken.' });
  });
});

describe('readFormProblem', () => {
  it('puts a mistake beside its box, renamed to the name the form uses', () => {
    const problem = readFormProblem(
      invalid({ path: 'priceMaxCentavos', message: 'Too low.' }),
      ['priceTo'],
      (path) => (path === 'priceMaxCentavos' ? 'priceTo' : path),
    );
    expect(problem).toEqual({ fieldErrors: { priceTo: 'Too low.' }, formError: null });
  });

  it('gives a mistake in one item of a list to the box of the list', () => {
    const problem = readFormProblem(invalid({ path: 'subdomainSlugs.0', message: 'Unknown.' }), [
      'subdomainSlugs',
    ]);
    expect(problem.fieldErrors).toEqual({ subdomainSlugs: 'Unknown.' });
  });

  it('never shows the generic validation sentence when no box explains it', () => {
    const problem = readFormProblem(invalid({ path: 'mystery', message: 'Invalid input' }), ['title']);
    expect(problem).toEqual({ fieldErrors: {}, formError: en['forms.unexpected'] });
  });

  it("keeps the server's own words for any other refusal", () => {
    const problem = readFormProblem(
      refused(409, { code: 'CONFLICT', message: 'You have reached 3 offers.' }),
      ['title'],
    );
    expect(problem).toEqual({ fieldErrors: {}, formError: 'You have reached 3 offers.' });
  });
});

describe('withoutField', () => {
  it('drops one box and leaves the rest', () => {
    expect(withoutField({ a: '1', b: '2' }, 'a')).toEqual({ b: '2' });
  });

  it('returns the same object when there is nothing to drop', () => {
    const errors = { a: '1' };
    expect(withoutField(errors, 'b')).toBe(errors);
  });
});
