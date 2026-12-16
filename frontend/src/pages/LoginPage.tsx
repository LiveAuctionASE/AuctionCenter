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
  emailError,
  loginPasswordError,
  focusFirstInvalid,
} from '../utils/validation';

type LoginErrors = { email?: string; password?: string };

export function LoginPage() {
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function clearError(name: keyof LoginErrors) {
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    const nextErrors: LoginErrors = {
      email: emailError(email),
      password: loginPasswordError(password),
    };
    setErrors(nextErrors);
    setFormError(undefined);
    if (focusFirstInvalid(form, nextErrors)) return;

    setIsSubmitting(true);
    try {
      await login({ email, password });
      navigate(safeReturnTo(search.get('returnTo')), { replace: true });
    } catch (error) {
      const fields = apiFieldErrors(error, ['email', 'password']);
      setErrors(fields);
      focusFirstInvalid(form, fields);
      setFormError(
        error instanceof AuthError && error.code === 'invalid-credentials'
          ? 'Email or password is incorrect.'
          : error instanceof AuthError && error.code === 'account-disabled'
            ? 'Your account is disabled. Contact an administrator.'
            : apiErrorMessage(error),
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <PageHeading>Login</PageHeading>
      <p>Log in to bid on lots and follow your auctions.</p>
      {search.get('passwordChanged') === '1' && (
        <Alert tone="success" title="Password changed">
          Log in with your new password.
        </Alert>
      )}
      <form className="form" noValidate onSubmit={handleSubmit}>
        {formError && (
          <Alert tone="error" title="Login failed">
            <p>{formError}</p>
          </Alert>
        )}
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
          autoComplete="current-password"
          error={errors.password}
          onChange={() => clearError('password')}
          required
        />
        <div className="button-row">
          <Button
            type="submit"
            isLoading={isSubmitting}
            disabled={status === 'loading'}
          >
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </Button>
        </div>
      </form>
      <div className="form-links">
        <Link to="/forgot-password">Forgot your password?</Link>
        <p>
          No account yet?{' '}
          <Link to={`/register${search.toString() ? `?${search}` : ''}`}>
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
