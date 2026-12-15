import { AuctionAccessPanel } from '../components/organisms/AuctionAccessPanel';
import { Link, useParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { EmptyState } from '../components/molecules/EmptyState';
import { LoadingState } from '../components/molecules/LoadingState';
import { LotCard } from '../components/molecules/LotCard';
import { Section } from '../components/molecules/Section';
import { useAsyncData } from '../hooks/useAsyncData';
import { getAuction, getAuctionLots } from '../services/auctionService';
import { formatDateTime } from '../utils/format';

async function loadAuctionWithLots(auctionId: string) {
  const [auction, lots] = await Promise.all([
    getAuction(auctionId),
    getAuctionLots(auctionId),
  ]);
  return { auction, lots };
}

export function AuctionDetailsPage() {
  const { auctionId = '' } = useParams();
  const { data, error, isLoading, retry } = useAsyncData(
    auctionId,
    loadAuctionWithLots,
  );

  if (isLoading) return <LoadingState label="Loading auction…" />;
  if (error !== undefined || !data) {
    return (
      <Alert tone="error" title="Could not load the auction" onRetry={retry}>
        <p>Check your connection and try again.</p>
      </Alert>
    );
  }

  const { auction, lots } = data;
  if (!auction) {
    return (
      <>
        <PageHeading>Auction not found</PageHeading>
        <p>This auction does not exist or has been removed.</p>
        <Link to="/auctions">Back to auctions</Link>
      </>
    );
  }

  return (
    <>
      <Link to="/auctions" className="back-link">
        Back to auctions
      </Link>
      <PageHeading>{auction.title}</PageHeading>
      <p>{auction.description}</p>
      <dl className="details">
        <dt>Starts</dt>
        <dd>
          <time dateTime={auction.startsAt}>
            {formatDateTime(auction.startsAt)}
          </time>
        </dd>
        <dt>Ends</dt>
        <dd>
          <time dateTime={auction.endsAt}>
            {formatDateTime(auction.endsAt)}
          </time>
        </dd>
      </dl>

      <AuctionAccessPanel auctionId={auctionId} />
      <Section title={`Lots (${lots.length})`}>
        {lots.length === 0 ? (
          <EmptyState title="No lots yet">
            <p>Lots for this auction will appear here.</p>
          </EmptyState>
        ) : (
          <div className="card-grid">
            {lots.map((lot) => (
              <LotCard key={lot.id} lot={lot} />
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
