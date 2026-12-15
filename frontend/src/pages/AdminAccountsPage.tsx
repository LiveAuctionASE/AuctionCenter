import { useState } from 'react';
import { PageHeading } from '../components/atoms/PageHeading';
import { TextField } from '../components/molecules/TextField';
import { DataState } from '../components/molecules/DataState';
import { Card } from '../components/molecules/Card';
import { AccountAccessForm } from '../components/organisms/AccountAccessForm';
import { getAccounts } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router';
export function AdminAccountsPage() {
  const result = useAsyncData('accounts', getAccounts);
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const accounts = result.data?.filter((account) =>
    `${account.name} ${account.email}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading>Manage accounts</PageHeading>
      <p>
        Assign staff roles and enable or disable accounts. Public registration
        creates bidders only.
      </p>
      <TextField
        label="Find account"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        <div className="stack">
          {accounts?.length === 0 && <p>No matching accounts.</p>}
          {accounts?.map((account) => (
            <Card key={account.id} title={account.name}>
              <p>{account.email}</p>
              <AccountAccessForm
                account={account}
                onSaved={(saved) => {
                  if (saved.id === user?.id) {
                    setUser(saved);
                    if (!saved.roles.includes('admin')) {
                      navigate(
                        saved.roles.includes('auction-manager')
                          ? '/management'
                          : saved.roles.includes('cataloguer')
                            ? '/catalogue'
                            : '/account',
                        { replace: true },
                      );
                    }
                  }
                  result.retry();
                }}
              />
            </Card>
          ))}
        </div>
      </DataState>
    </>
  );
}
