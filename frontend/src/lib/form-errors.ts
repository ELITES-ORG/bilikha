import { AxiosError } from 'axios';
import { ApiError, toApiError } from './api-client';

/** What is wrong with each box, by the box's own name. */
export type FieldErrors = Record<string, string>;

/**
 * Turns the API's validation envelope into a map keyed by field name, so each
 * input can render its own message instead of one banner listing everything.
 * Takes the raw axios error or the `ApiError` some features turn it into.
 */
export function toFieldErrors(error: unknown): FieldErrors {
  const known = error instanceof AxiosError && error.response ? toApiError(error) : error;
  if (!(known instanceof ApiError)) return {};
  const { details } = known;

  if (Array.isArray(details)) {
    const map: FieldErrors = {};
    for (const item of details as { path?: string; message?: string }[]) {
      if (item.path && item.message && !map[item.path]) map[item.path] = item.message;
    }
    return map;
  }

  if (details && typeof details === 'object' && 'field' in details) {
    return { [String((details as { field: unknown }).field)]: known.message };
  }

  return {};
}

export interface FormProblem {
  /** Shown beside the boxes. Empty when no box explains what happened. */
  fieldErrors: FieldErrors;
  /** Shown for the whole form, only when no box explains it. */
  formError: string | null;
}

/**
 * Sorts a failed save into the boxes of one form. `boxes` are the names the
 * form can show an error beside; `rename` turns a server path into one of them.
 * A mistake in one item of a list (`subdomainSlugs.0`) belongs to the list's box.
 *
 * Anything no box can show becomes the form's own message, so a refusal is
 * never silent.
 */
export function readFormProblem(
  error: unknown,
  boxes: readonly string[],
  rename: (path: string) => string = (path) => path,
): FormProblem {
  const fieldErrors: FieldErrors = {};
  for (const [path, message] of Object.entries(toFieldErrors(error))) {
    const name = rename(path);
    const box = boxes.find((candidate) => name === candidate || name.startsWith(`${candidate}.`));
    if (box && !fieldErrors[box]) fieldErrors[box] = message;
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, formError: null };
  return { fieldErrors, formError: toApiError(error).message };
}

/** The errors without one box's, for when that box is changed. */
export function withoutField(errors: FieldErrors, box: string): FieldErrors {
  if (!errors[box]) return errors;
  const next = { ...errors };
  delete next[box];
  return next;
}
