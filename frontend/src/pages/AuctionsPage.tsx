import { Link } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { AuctionPhaseRow } from '../components/molecules/AuctionPhaseRow';
import { AuctionSchedule } from '../components/molecules/AuctionSchedule';
import { Card } from '../components/molecules/Card';
import { EmptyState } from '../components/molecules/EmptyState';
import { LoadingState } from '../components/molecules/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { getAuctions } from '../services/auctionService';

export function AuctionsPage() {
  return (
    <>
      <PageHeading>Auctions</PageHeading>
      <AuctionList />
    </>
  );
}

function AuctionList() {
  const {
    data: auctions,
    error,
    isLoading,
    retry,
  } = useAsyncData('all', getAuctions);

  if (isLoading) return <LoadingState label="Loading auctions…" />;
  if (error !== undefined || !auctions) {
    return (
      <Alert tone="error" title="Could not load auctions" onRetry={retry}>
        <p>Check your connection and try again.</p>
      </Alert>
    );
  }
  if (auctions.length === 0) {
    return (
      <EmptyState title="No auctions yet">
        <p>New auctions will appear here.</p>
      </EmptyState>
    );
  }

  return (
    <div className="card-grid">
      {auctions.map((auction) => (
        <Card
          key={auction.id}
          title={
            <Link to={`/auctions/${encodeURIComponent(auction.id)}`}>
              {auction.title}
            </Link>
          }
        >
          <p>{auction.description}</p>
          <AuctionSchedule auction={auction}>
            <AuctionPhaseRow auction={auction} />
            <dt>Lots</dt>
            <dd>{auction.lotCount}</dd>
          </AuctionSchedule>
        </Card>
      ))}
    </div>
  );
}
