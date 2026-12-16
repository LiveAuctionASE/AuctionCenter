import type { AdminAccount } from '../../types/access';
import { AccountAccessForm } from './AccountAccessForm';
import { AccountSummary } from '../molecules/AccountSummary';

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
    <article className="account-card">
      <AccountSummary name={account.name} email={account.email}>
        <div className="account-badges">
          <span className={`account-status account-status-${account.status}`}>
            <span aria-hidden="true" />
            {account.status === 'active' ? 'Active' : 'Disabled'}
          </span>
          {isCurrentUser && <span className="account-self">You</span>}
        </div>
      </AccountSummary>
      <AccountAccessForm account={account} onSaved={onSaved} />
    </article>
  );
}
