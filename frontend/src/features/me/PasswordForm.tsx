import { useState, type FormEvent } from 'react';
import { AxiosError } from 'axios';
import { Button, Input, useToast } from '@/components/ui';
import { toApiError } from '@/lib/api-client';
import { readFormProblem, type FormProblem } from '@/lib/form-errors';
import { useFormErrors } from '@/lib/use-form-errors';
import { useChangePassword } from './api';

interface PasswordFormState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const EMPTY_FORM: PasswordFormState = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

/** A wrong current password is a 401 with no box named, so name it here. */
function readProblem(error: unknown): FormProblem {
  if (error instanceof AxiosError && error.response?.status === 401) {
    return { fieldErrors: { currentPassword: toApiError(error).message }, formError: null };
  }
  return readFormProblem(error, Object.keys(EMPTY_FORM));
}

export function PasswordForm() {
  const toast = useToast();
  const changePassword = useChangePassword();
  const [form, setForm] = useState<PasswordFormState>(EMPTY_FORM);
  const { formRef, fieldErrors, formError, showProblem, showErrors, clearError } = useFormErrors();

  function update(key: keyof PasswordFormState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    showErrors({});

    try {
      await toast.run(
        'Changing password…',
        async () => {
          await changePassword.mutateAsync(form);
          setForm(EMPTY_FORM);
        },
        {
          success: 'Password changed. Your other devices were signed out.',
          error: (error) => readProblem(error).formError,
        },
      );
    } catch (error) {
      showProblem(readProblem(error));
    }
  }

  const incomplete =
    !form.currentPassword || !form.newPassword || !form.confirmPassword;

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void onSubmit(event)}
      className="space-y-4"
      noValidate
    >
      {formError && (
        <p
          className="rounded-md border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-700"
          role="alert"
        >
          {formError}
        </p>
      )}
      <Input
        label="Current password"
        type="password"
        required
        autoComplete="current-password"
        value={form.currentPassword}
        onChange={(event) => update('currentPassword', event.target.value)}
        error={fieldErrors.currentPassword}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="New password"
          type="password"
          required
          autoComplete="new-password"
          hint="At least 10 characters."
          value={form.newPassword}
          onChange={(event) => update('newPassword', event.target.value)}
          error={fieldErrors.newPassword}
        />
        <Input
          label="Confirm new password"
          type="password"
          required
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
          error={fieldErrors.confirmPassword}
        />
      </div>
      <Button
        type="submit"
        loading={changePassword.isPending}
        disabled={incomplete || changePassword.isPending}
      >
        Change password
      </Button>
    </form>
  );
}
