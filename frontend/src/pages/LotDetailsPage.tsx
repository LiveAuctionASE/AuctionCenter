import { AuctionAccessPanel } from '../components/organisms/AuctionAccessPanel';
import { Link, useParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { LoadingState } from '../components/molecules/LoadingState';
import { LotFacts } from '../components/molecules/LotFacts';
import { LotGallery } from '../components/molecules/LotGallery';
import { Section } from '../components/molecules/Section';
import { useAsyncData } from '../hooks/useAsyncData';
import { getAuction, getLot } from '../services/auctionService';

// The parent auction gives the lot its status and the link back.
async function loadLot(key: string) {
  const [auctionId, lotId] = JSON.parse(key) as [string, string];
  const [lot, auction] = await Promise.all([
    getLot(lotId),
    getAuction(auctionId),
  ]);
  return { lot, auction };
}

export function LotDetailsPage() {
  const { auctionId = '', lotId = '' } = useParams();
  const { data, error, isLoading, retry } = useAsyncData(
    JSON.stringify([auctionId, lotId]),
    loadLot,
  );
  const auctionPath = `/auctions/${encodeURIComponent(auctionId)}`;

  if (isLoading) return <LoadingState label="Loading lot…" />;
  if (error !== undefined || !data) {
    return (
      <Alert tone="error" title="Could not load the lot" onRetry={retry}>
        <p>Check your connection and try again.</p>
      </Alert>
    );
  }
  const { lot, auction } = data;
  if (!lot || !auction || lot.auctionId !== auctionId) {
    return (
      <>
        <PageHeading>Lot not found</PageHeading>
        <p>
          This lot does not exist, is not public, or is not part of this
          auction.
        </p>
        <Link to={auctionPath}>Back to auction</Link>
      </>
    );
  }

  return (
    <>
      <Link to={auctionPath} className="back-link">
        Back to {auction.title}
      </Link>
      <div className="lot-layout">
        <LotGallery key={lot.id} lot={lot} />
        <div>
          <p className="lot-number">Lot {lot.lotNumber}</p>
          <PageHeading>{lot.title}</PageHeading>
          <p className="lot-text">{lot.description}</p>
          <LotFacts lot={lot} auction={auction} />
        </div>
      </div>
      <Section title="Condition report">
        <p className="lot-text">
          {lot.conditionReport?.trim() ||
            'No condition report has been provided for this lot.'}
        </p>
      </Section>
      <AuctionAccessPanel auctionId={auctionId} lot={lot} />
    </>
  );
}
