import { useState } from 'react';
import { PageHeading } from '../components/atoms/PageHeading';
import { Button } from '../components/atoms/Button';
import { TextField } from '../components/molecules/TextField';
import { DataState } from '../components/molecules/DataState';
import { Card } from '../components/molecules/Card';
import { AccountAccessForm } from '../components/organisms/AccountAccessForm';
import { getAccounts } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router';
function loadAccounts(key: string) {
  const { search, page } = JSON.parse(key) as { search: string; page: number };
  return getAccounts(search, page);
}
export function AdminAccountsPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const result = useAsyncData(
    JSON.stringify({ search: query, page }),
    loadAccounts,
  );
  const accounts = result.data;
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
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(1);
        }}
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
      <div className="button-row" aria-label="Account pages">
        <Button
          disabled={page === 1 || result.isLoading}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          disabled={result.isLoading || !accounts || accounts.length < 100}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </>
  );
}
