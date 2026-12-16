import { roleLabels } from '../types/auth';
import { PageHeading } from '../components/atoms/PageHeading';
import { Section } from '../components/molecules/Section';
import {
  ProfileForm,
  ChangePasswordForm,
} from '../components/organisms/AccountForms';
import { useAuth } from '../hooks/useAuth';
export function AccountPage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeading>My account</PageHeading>
      <p>Roles: {user?.roles.map((role) => roleLabels[role]).join(', ')}</p>
      <Section title="Account details">
        <ProfileForm />
      </Section>
      <Section title="Change password">
        <ChangePasswordForm />
      </Section>
    </>
  );
}
