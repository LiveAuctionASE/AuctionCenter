import type { AdminAccount } from '../../types/access';
import { AccountAccessForm } from './AccountAccessForm';

export function AccountAccessCard({
  account,
  isCurrentUser,
  onSaved,
}: {
  account: AdminAccount;
  isCurrentUser: boolean;
  onSaved: (account: AdminAccount) => void;
}) {
  const initials = account.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  return (
    <article className="account-card">
      <header className="account-summary">
        <div className="account-avatar" aria-hidden="true">
          {initials}
        </div>
        <div className="account-identity">
          <h2>{account.name}</h2>
          <p className="account-email">{account.email}</p>
          <div className="account-badges">
            <span className={`account-status account-status-${account.status}`}>
              <span aria-hidden="true" />
              {account.status === 'active' ? 'Active' : 'Disabled'}
            </span>
            {isCurrentUser && <span className="account-self">You</span>}
          </div>
        </div>
      </header>
      <AccountAccessForm account={account} onSaved={onSaved} />
    </article>
  );
}
