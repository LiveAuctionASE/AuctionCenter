import { useState } from 'react';
import { PageHeading } from '../components/atoms/PageHeading';
import { Button } from '../components/atoms/Button';
import { TextField } from '../components/molecules/TextField';
import { SelectField } from '../components/molecules/SelectField';
import { DataState } from '../components/molecules/DataState';
import { EmptyState } from '../components/molecules/EmptyState';
import { AccountAccessCard } from '../components/organisms/AccountAccessCard';
import { getAccounts } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router';
function loadAccounts(key: string) {
  const { search, page, pageSize } = JSON.parse(key) as {
    search: string;
    page: number;
    pageSize: number;
  };
  return getAccounts(search, page, pageSize);
}
export function AdminAccountsPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const result = useAsyncData(
    JSON.stringify({ search: query, page, pageSize }),
    loadAccounts,
  );
  const accounts = result.data;
  return (
    <div className="accounts-page">
      <header className="accounts-page-heading">
        <PageHeading>Manage accounts</PageHeading>
        <p className="accounts-description">
          Manage your community’s access. Assign staff roles and enable or
          disable accounts. Public registration creates bidders only.
        </p>
      </header>
      <section className="accounts-toolbar" aria-label="Account search">
        <div className="accounts-search">
          <TextField
            label="Find account"
            type="search"
            placeholder="Search by name or email"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
          <p className="accounts-count" role="status">
            {accounts &&
              `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'} on this page`}
          </p>
        </div>
        <div className="accounts-page-size">
          <SelectField
            label="Accounts per page"
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
          >
            {[10, 20, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </SelectField>
        </div>
      </section>
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        <div className="accounts-list">
          {accounts?.length === 0 && (
            <EmptyState title="No matching accounts.">
              Try a different name or email, or clear your search.
            </EmptyState>
          )}
          {accounts?.map((account) => (
            <AccountAccessCard
              key={account.id}
              account={account}
              isCurrentUser={account.id === user?.id}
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
          ))}
        </div>
      </DataState>
      <div className="accounts-pagination" aria-label="Account pages">
        <Button
          variant="secondary"
          disabled={page === 1 || result.isLoading}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="secondary"
          disabled={result.isLoading || !accounts || accounts.length < pageSize}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
