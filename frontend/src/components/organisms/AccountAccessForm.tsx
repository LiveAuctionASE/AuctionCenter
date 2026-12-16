import { roles, roleLabels } from '../../types/auth';
import type { AdminAccount } from '../../types/access';
import { updateAccountAccess } from '../../services/accessService';
import { textValue } from '../../utils/form';
import { ActionForm } from './ActionForm';
import { CheckboxField } from '../molecules/CheckboxField';
import { SelectField } from '../molecules/SelectField';
export function AccountAccessForm({
  account,
  onSaved,
}: {
  account: AdminAccount;
  onSaved: (account: AdminAccount) => void;
}) {
  return (
    <ActionForm
      label={`Access for ${account.email}`}
      className="account-access-form"
      submitLabel="Save access"
      validate={(data) => ({
        roles: data.getAll('roles').length
          ? undefined
          : 'Select at least one role.',
      })}
      action={async (data) => {
        onSaved(
          await updateAccountAccess(account.id, {
            roles: roles.filter((role) => data.getAll('roles').includes(role)),
            status:
              textValue(data, 'status') === 'disabled' ? 'disabled' : 'active',
          }),
        );
      }}
    >
      {(errors) => (
        <>
          <fieldset className="account-roles">
            <legend>Roles</legend>
            <p className="account-roles-hint">
              Choose one or more roles for this account.
            </p>
            <div className="account-role-options">
              {roles.map((role, index) => (
                <CheckboxField
                  key={role}
                  name="roles"
                  value={role}
                  label={roleLabels[role]}
                  defaultChecked={account.roles.includes(role)}
                  error={index === 0 ? errors.roles : undefined}
                />
              ))}
            </div>
          </fieldset>
          <SelectField
            name="status"
            label="Account status"
            defaultValue={account.status}
          >
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </SelectField>
        </>
      )}
    </ActionForm>
  );
}
