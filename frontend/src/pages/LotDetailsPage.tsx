import { AuctionAccessPanel } from '../components/organisms/AuctionAccessPanel';
import { Link, useParams } from 'react-router';
import { LotImage } from '../components/atoms/LotImage';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { LoadingState } from '../components/molecules/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { getLot } from '../services/auctionService';
import { formatDateTime, formatPrice } from '../utils/format';

export function LotDetailsPage() {
  const { auctionId = '', lotId = '' } = useParams();
  const { data: lot, error, isLoading, retry } = useAsyncData(lotId, getLot);
  const auctionPath = `/auctions/${auctionId}`;

  if (isLoading) return <LoadingState label="Loading lot…" />;
  if (error !== undefined) {
    return (
      <Alert tone="error" title="Could not load the lot" onRetry={retry}>
        <p>Check your connection and try again.</p>
      </Alert>
    );
  }
  if (!lot || lot.auctionId !== auctionId) {
    return (
      <>
        <PageHeading>Lot not found</PageHeading>
        <p>This lot does not exist or is not part of this auction.</p>
        <Link to={auctionPath}>Back to auction</Link>
      </>
    );
  }

  return (
    <>
      <Link to={auctionPath} className="back-link">
        Back to auction
      </Link>
      <div className="lot-layout">
        <LotImage src={lot.imageUrl} alt={lot.title} />
        <div>
          <p className="lot-number">Lot {lot.lotNumber}</p>
          <PageHeading>{lot.title}</PageHeading>
          <p>{lot.description}</p>
          <dl className="details">
            <dt>Starting price</dt>
            <dd>{formatPrice(lot.startingPrice)}</dd>
            <dt>Closes</dt>
            <dd>
              <time dateTime={lot.closesAt}>
                {formatDateTime(lot.closesAt)}
              </time>
            </dd>
          </dl>
        </div>
      </div>
      <AuctionAccessPanel auctionId={auctionId} lot={lot} />
    </>
  );
}
