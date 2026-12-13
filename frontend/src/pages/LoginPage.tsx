import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/atoms/Button';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { TextField } from '../components/molecules/TextField';
import { useAuth } from '../hooks/useAuth';
import { AuthError } from '../services/authService';
import { emailError, focusFirstInvalid } from '../utils/validation';

type LoginErrors = { email?: string; password?: string };

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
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
      password: password ? undefined : 'Enter your password.',
    };
    setErrors(nextErrors);
    setFormError(undefined);
    if (focusFirstInvalid(form, nextErrors)) return;

    setIsSubmitting(true);
    try {
      await login({ email, password });
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(
        error instanceof AuthError && error.code === 'invalid-credentials'
          ? 'Email or password is incorrect.'
          : 'Something went wrong. Please try again.',
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <PageHeading>Login</PageHeading>
      <p>Log in to bid on lots and follow your auctions.</p>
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
          <Button type="submit" isLoading={isSubmitting}>
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </Button>
        </div>
      </form>
      <div className="form-links">
        <Link to="/forgot-password">Forgot your password?</Link>
        <p>
          No account yet? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  );
}
