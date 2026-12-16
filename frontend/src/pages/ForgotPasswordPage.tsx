import { apiErrorMessage, apiFieldErrors } from '../utils/apiError';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/atoms/Button';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { TextField } from '../components/molecules/TextField';
import { requestPasswordReset } from '../services/authService';
import { emailError, focusFirstInvalid } from '../utils/validation';

export function ForgotPasswordPage() {
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const email = String(new FormData(form).get('email') ?? '').trim();
    const nextError = emailError(email);
    setError(nextError);
    setFormError(undefined);
    if (focusFirstInvalid(form, { email: nextError })) return;

    setIsSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSentTo(email);
    } catch (failure) {
      const fields = apiFieldErrors(failure, ['email']);
      setError(fields.email);
      focusFirstInvalid(form, fields);
      setFormError(apiErrorMessage(failure));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <PageHeading>Forgot password</PageHeading>
      {sentTo ? (
        <Alert tone="success" title="Check your email">
          <p>
            If an account exists for {sentTo}, we have sent a link to reset your
            password.
          </p>
        </Alert>
      ) : (
        <>
          <p>
            Enter the email address of your account and we will send you a link
            to reset your password.
          </p>
          <form className="form" noValidate onSubmit={handleSubmit}>
            {formError && (
              <Alert tone="error" title="The link was not sent">
                <p>{formError}</p>
              </Alert>
            )}
            <TextField
              name="email"
              type="email"
              label="Email"
              autoComplete="email"
              error={error}
              onChange={() => setError(undefined)}
              required
            />
            <div className="button-row">
              <Button type="submit" isLoading={isSubmitting}>
                {isSubmitting ? 'Sending…' : 'Send reset link'}
              </Button>
            </div>
          </form>
        </>
      )}
      <div className="form-links">
        <Link to="/login">Back to login</Link>
      </div>
    </div>
  );
}
