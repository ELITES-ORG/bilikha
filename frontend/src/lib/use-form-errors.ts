import { useCallback, useEffect, useRef, useState } from 'react';
import { withoutField, type FieldErrors, type FormProblem } from './form-errors';

/** A box in error, or a group of them (`data-invalid`) such as the craft picker. */
const WRONG = '[aria-invalid="true"], [data-invalid="true"]';
const CONTROL = 'input, select, textarea, button';

/**
 * Takes the person to the first thing wrong in a form: the first box in error
 * that can take focus, or else the message for the whole form. Returns the
 * element, for the caller to know there was one.
 */
export function goToFirstError(form: HTMLElement | null): HTMLElement | null {
  if (!form) return null;
  for (const wrong of form.querySelectorAll<HTMLElement>(WRONG)) {
    const box = wrong.matches(CONTROL) ? wrong : wrong.querySelector<HTMLElement>(CONTROL);
    if (!box || box.matches(':disabled')) continue;
    // Focus alone would scroll the box only just into view, under the header.
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'center' });
    return box;
  }
  const message = form.querySelector<HTMLElement>('[role="alert"]');
  message?.scrollIntoView({ block: 'center' });
  return message;
}

/**
 * The one way a form shows what is wrong (frontend/DESIGN.md, "Form errors"):
 * every mistake at once, each beside its box, with focus on the first. Put
 * `formRef` on the `<form>`, and call `clearError` when a box changes.
 */
export function useFormErrors() {
  const formRef = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState<FormProblem>({ fieldErrors: {}, formError: null });
  const goThere = useRef(false);

  // After the render that draws the errors, and only for errors just shown:
  // clearing one box must not pull the person to the next.
  useEffect(() => {
    if (!goThere.current) return;
    goThere.current = false;
    goToFirstError(formRef.current);
  }, [problem]);

  const showProblem = useCallback((next: FormProblem) => {
    goThere.current = next.formError !== null || Object.keys(next.fieldErrors).length > 0;
    setProblem(next);
  }, []);

  /** Shows errors found before sending. Returns whether there were any. */
  const showErrors = useCallback(
    (fieldErrors: FieldErrors): boolean => {
      showProblem({ fieldErrors, formError: null });
      return Object.keys(fieldErrors).length > 0;
    },
    [showProblem],
  );

  const clearError = useCallback((box: string) => {
    setProblem((current) => {
      const fieldErrors = withoutField(current.fieldErrors, box);
      return fieldErrors === current.fieldErrors ? current : { ...current, fieldErrors };
    });
  }, []);

  return { formRef, ...problem, showProblem, showErrors, clearError };
}
