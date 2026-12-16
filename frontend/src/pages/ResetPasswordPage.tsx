import { apiErrorMessage, apiFieldErrors } from '../utils/apiError';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../components/atoms/Button';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { TextField } from '../components/molecules/TextField';
import { AuthError, resetPassword } from '../services/authService';
import {
  confirmPasswordError,
  focusFirstInvalid,
  passwordHint,
  newPasswordError,
} from '../utils/validation';

type ResetErrors = { password?: string; confirmPassword?: string };
type Status = 'idle' | 'submitting' | 'done' | 'invalid-link' | 'failed';

// Opened from the link in the reset email: /reset-password?token=...
export function ResetPasswordPage() {
  const { refresh } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [failure, setFailure] = useState<string>();
  const [errors, setErrors] = useState<ResetErrors>({});
  const [status, setStatus] = useState<Status>(token ? 'idle' : 'invalid-link');

  function clearError(name: keyof ResetErrors) {
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'submitting' || !token) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get('password') ?? '');
    const confirmPassword = String(data.get('confirmPassword') ?? '');
    const nextErrors: ResetErrors = {
      password: newPasswordError(password),
      confirmPassword: confirmPasswordError(password, confirmPassword),
    };
    setErrors(nextErrors);
    if (focusFirstInvalid(form, nextErrors)) return;

    setStatus('submitting');
    try {
      await resetPassword({ token, password });
      await refresh();
      setStatus('done');
    } catch (error) {
      const fields = apiFieldErrors(error, ['password']);
      setErrors(fields);
      focusFirstInvalid(form, fields);
      setFailure(apiErrorMessage(error));
      setStatus(
        error instanceof AuthError && error.code === 'invalid-token'
          ? 'invalid-link'
          : 'failed',
      );
    }
  }

  if (status === 'done') {
    return (
      <div className="auth-page">
        <PageHeading>Reset password</PageHeading>
        <Alert tone="success" title="Password changed">
          <p>You can now log in with your new password.</p>
        </Alert>
        <div className="form-links">
          <Link to="/login">Log in</Link>
        </div>
      </div>
    );
  }

  if (status === 'invalid-link') {
    return (
      <div className="auth-page">
        <PageHeading>Reset password</PageHeading>
        <Alert tone="error" title="This reset link is not valid">
          <p>The link is incomplete or has expired.</p>
        </Alert>
        <div className="form-links">
          <Link to="/forgot-password">Request a new link</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <PageHeading>Reset password</PageHeading>
      <p>Choose a new password for your account.</p>
      <form className="form" noValidate onSubmit={handleSubmit}>
        {status === 'failed' && (
          <Alert tone="error" title="Password not changed">
            <p>{failure}</p>
          </Alert>
        )}
        <TextField
          name="password"
          type="password"
          label="New password"
          hint={passwordHint}
          autoComplete="new-password"
          error={errors.password}
          onChange={() => clearError('password')}
          required
        />
        <TextField
          name="confirmPassword"
          type="password"
          label="Confirm new password"
          autoComplete="new-password"
          error={errors.confirmPassword}
          onChange={() => clearError('confirmPassword')}
          required
        />
        <div className="button-row">
          <Button type="submit" isLoading={status === 'submitting'}>
            {status === 'submitting' ? 'Saving…' : 'Reset password'}
          </Button>
        </div>
      </form>
    </div>
  );
}
