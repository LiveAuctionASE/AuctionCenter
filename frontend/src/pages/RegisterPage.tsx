import { apiErrorMessage, apiFieldErrors } from '../utils/apiError';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { safeReturnTo } from '../utils/access';
import { Button } from '../components/atoms/Button';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { TextField } from '../components/molecules/TextField';
import { useAuth } from '../hooks/useAuth';
import { AuthError } from '../services/authService';
import {
  confirmPasswordError,
  nameError,
  emailError,
  focusFirstInvalid,
  passwordHint,
  newPasswordError,
} from '../utils/validation';

type RegisterErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export function RegisterPage() {
  const { register, status } = useAuth();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function clearError(name: keyof RegisterErrors) {
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    const confirmPassword = String(data.get('confirmPassword') ?? '');
    const nextErrors: RegisterErrors = {
      name: nameError(name),
      email: emailError(email),
      password: newPasswordError(password),
      confirmPassword: confirmPasswordError(password, confirmPassword),
    };
    setErrors(nextErrors);
    setFormError(undefined);
    if (focusFirstInvalid(form, nextErrors)) return;

    setIsSubmitting(true);
    try {
      await register({ name, email, password });
      navigate(safeReturnTo(search.get('returnTo')), { replace: true });
    } catch (error) {
      const fields = apiFieldErrors(error, ['name', 'email', 'password']);
      setErrors(fields);
      focusFirstInvalid(form, fields);
      setFormError(
        error instanceof AuthError && error.code === 'email-taken'
          ? 'An account with this email already exists. Log in or use another email.'
          : apiErrorMessage(error),
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <PageHeading>Register</PageHeading>
      <p>Create an account to bid on lots.</p>
      <form className="form" noValidate onSubmit={handleSubmit}>
        {formError && (
          <Alert tone="error" title="Registration failed">
            <p>{formError}</p>
          </Alert>
        )}
        <TextField
          name="name"
          label="Full name"
          autoComplete="name"
          error={errors.name}
          onChange={() => clearError('name')}
          required
        />
        <TextField
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          error={errors.email}
          onChange={() => clearError('email')}
          required
        />
        <TextField
          name="password"
          type="password"
          label="Password"
          hint={passwordHint}
          autoComplete="new-password"
          error={errors.password}
          onChange={() => clearError('password')}
          required
        />
        <TextField
          name="confirmPassword"
          type="password"
          label="Confirm password"
          autoComplete="new-password"
          error={errors.confirmPassword}
          onChange={() => clearError('confirmPassword')}
          required
        />
        <div className="button-row">
          <Button
            type="submit"
            isLoading={isSubmitting}
            disabled={status === 'loading'}
          >
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </Button>
        </div>
      </form>
      <div className="form-links">
        <p>
          Already have an account?{' '}
          <Link to={`/login${search.toString() ? `?${search}` : ''}`}>
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
