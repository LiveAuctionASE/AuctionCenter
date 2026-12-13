import { Link } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { Card } from '../components/molecules/Card';
import { EmptyState } from '../components/molecules/EmptyState';
import { LoadingState } from '../components/molecules/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { getAuctions } from '../services/auctionService';
import { formatDateTime } from '../utils/format';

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
          title={<Link to={`/auctions/${auction.id}`}>{auction.title}</Link>}
        >
          <p>{auction.description}</p>
          <dl className="details">
            <dt>Starts</dt>
            <dd>
              <time dateTime={auction.startsAt}>
                {formatDateTime(auction.startsAt)}
              </time>
            </dd>
            <dt>Lots</dt>
            <dd>{auction.lotCount}</dd>
          </dl>
        </Card>
      ))}
    </div>
  );
}
