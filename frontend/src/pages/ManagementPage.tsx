import { PageHeader } from '../components/molecules/PageHeader';
import { ButtonLink } from '../components/atoms/Button';
import { DataState } from '../components/molecules/DataState';
import { ManagedAuctionCard } from '../components/molecules/ManagedAuctionCard';
import { EmptyState } from '../components/molecules/EmptyState';
import { getManagedAuctions } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
export function ManagementPage() {
  const result = useAsyncData('auctions', getManagedAuctions);
  return (
    <div className="settings-page">
      <PageHeader
        title="Manage auctions"
        description="Review auction schedules and statuses, manage publication and oversee bidder access."
        action={
          <ButtonLink to="/management/auctions/new">Create auction</ButtonLink>
        }
      />
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        <div className="stack">
          {result.data?.length === 0 && (
            <EmptyState title="No auctions to manage.">
              Create your first draft auction to get started.
            </EmptyState>
          )}
          {result.data?.map((auction) => (
            <ManagedAuctionCard key={auction.id} auction={auction} />
          ))}
        </div>
      </DataState>
    </div>
  );
}
