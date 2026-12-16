import { useAuth } from '../../hooks/useAuth';
import { changePassword, updateAccount } from '../../services/authService';
import { textValue, passwordValue, requiredValue } from '../../utils/form';
import {
  nameError,
  passwordHint,
  emailError,
  newPasswordError,
  confirmPasswordError,
} from '../../utils/validation';
import { TextField } from '../molecules/TextField';
import { ActionForm } from './ActionForm';

export function ProfileForm() {
  const { user, setUser } = useAuth();
  return (
    <ActionForm
      label="Account details"
      className="account-settings-form"
      submitLabel="Save account"
      successMessage="Account updated"
      validate={(data) => ({
        name: nameError(textValue(data, 'name')),
        email: emailError(textValue(data, 'email')),
        currentPassword: requiredValue(data, 'currentPassword'),
      })}
      action={async (data) => {
        setUser(
          await updateAccount({
            name: textValue(data, 'name'),
            email: textValue(data, 'email'),
            currentPassword: passwordValue(data, 'currentPassword'),
          }),
        );
      }}
    >
      {(errors) => (
        <>
          <TextField
            name="name"
            label="Full name"
            defaultValue={user?.name}
            autoComplete="name"
            error={errors.name}
            required
          />
          <TextField
            name="email"
            label="Email"
            type="email"
            defaultValue={user?.email}
            autoComplete="email"
            error={errors.email}
            required
          />
          <TextField
            name="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={errors.currentPassword}
            required
          />
        </>
      )}
    </ActionForm>
  );
}
export function ChangePasswordForm() {
  return (
    <ActionForm
      label="Change password"
      className="account-settings-form"
      submitLabel="Change password"
      validate={(data) => ({
        currentPassword: requiredValue(data, 'currentPassword'),
        password: newPasswordError(passwordValue(data)),
        confirmPassword: confirmPasswordError(
          passwordValue(data),
          passwordValue(data, 'confirmPassword'),
        ),
      })}
      action={async (data) => {
        await changePassword({
          currentPassword: passwordValue(data, 'currentPassword'),
          password: passwordValue(data),
        });
        // Reload clears account state after the server revokes all sessions.
        window.location.replace('/login?passwordChanged=1');
      }}
    >
      {(errors) => (
        <>
          <TextField
            name="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={errors.currentPassword}
            required
          />
          <TextField
            name="password"
            label="New password"
            type="password"
            hint={`${passwordHint} You will need to log in again.`}
            autoComplete="new-password"
            error={errors.password}
            required
          />
          <TextField
            name="confirmPassword"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword}
            required
          />
        </>
      )}
    </ActionForm>
  );
}
