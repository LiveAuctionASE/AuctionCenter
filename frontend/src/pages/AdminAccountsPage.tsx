import { useEffect, useState } from 'react';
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
async function loadAccounts(key: string) {
  const { search, page, pageSize } = JSON.parse(key) as {
    search: string;
    page: number;
    pageSize: number;
  };
  const accounts = await getAccounts(search, page, pageSize);
  // The API returns an array without a total, so a full page needs a lookahead.
  const hasNext =
    accounts.length === pageSize &&
    (await getAccounts(search, page + 1, pageSize)).length > 0;
  return { accounts, hasNext };
}
export function AdminAccountsPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [{ search, page }, setPagination] = useState({ search: '', page: 1 });
  const [pageSize, setPageSize] = useState(10);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPagination((current) =>
        current.search === query ? current : { search: query, page: 1 },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const result = useAsyncData(
    JSON.stringify({ search, page, pageSize }),
    loadAccounts,
  );
  const accounts = result.data?.accounts;
  const searchPending = query !== search;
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
            onChange={(event) => setQuery(event.target.value)}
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
              setPagination((current) => ({ ...current, page: 1 }));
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
          disabled={page === 1 || result.isLoading || searchPending}
          onClick={() =>
            setPagination((current) => ({ ...current, page: current.page - 1 }))
          }
        >
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="secondary"
          disabled={result.isLoading || searchPending || !result.data?.hasNext}
          onClick={() =>
            setPagination((current) => ({ ...current, page: current.page + 1 }))
          }
        >
          Next
        </Button>
      </div>
    </div>
  );
}
