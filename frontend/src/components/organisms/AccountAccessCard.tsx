import type { AdminAccount } from '../../types/access';
import { AccountAccessForm } from './AccountAccessForm';
import { AccountSummary } from '../molecules/AccountSummary';
import { StatusBadge } from '../atoms/StatusBadge';

export function AccountAccessCard({
  account,
  isCurrentUser,
  onSaved,
}: {
  account: AdminAccount;
  isCurrentUser: boolean;
  onSaved: (account: AdminAccount) => void;
}) {
  return (
    <article className="account-card surface-panel">
      <AccountSummary name={account.name} email={account.email}>
        <div className="account-badges">
          <StatusBadge
            tone={account.status === 'active' ? 'success' : 'neutral'}
            dot={account.status === 'active'}
          >
            {account.status === 'active' ? 'Active' : 'Disabled'}
          </StatusBadge>
          {isCurrentUser && <StatusBadge>You</StatusBadge>}
        </div>
      </AccountSummary>
      <AccountAccessForm account={account} onSaved={onSaved} />
    </article>
  );
}
