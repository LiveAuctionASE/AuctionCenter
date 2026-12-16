import { roleLabels } from '../types/auth';
import { PageHeading } from '../components/atoms/PageHeading';
import { Section } from '../components/molecules/Section';
import { AccountSummary } from '../components/molecules/AccountSummary';
import {
  ProfileForm,
  ChangePasswordForm,
} from '../components/organisms/AccountForms';
import { useAuth } from '../hooks/useAuth';
export function AccountPage() {
  const { user } = useAuth();
  return (
    <div className="account-settings-page">
      <header className="accounts-page-heading">
        <PageHeading>My account</PageHeading>
        <p className="accounts-description">
          Manage your personal details and keep your account secure.
        </p>
      </header>
      {user && (
        <div className="account-overview">
          <AccountSummary name={user.name} email={user.email} />
          <div className="account-overview-roles">
            <p>Roles</p>
            <ul className="account-role-badges" aria-label="Account roles">
              {user.roles.map((role) => (
                <li key={role} className="account-role">
                  {roleLabels[role]}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <Section
        title="Account details"
        description="Update your name and email address. Confirm your current password to save changes."
        variant="settings"
      >
        <ProfileForm />
      </Section>
      <Section
        title="Change password"
        description="Choose a strong password to protect your account. You will need to log in again after changing it."
        variant="settings"
      >
        <ChangePasswordForm />
      </Section>
    </div>
  );
}
