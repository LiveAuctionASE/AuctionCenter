import { Link } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { ButtonLink } from '../components/atoms/Button';
import { AuctionPhaseRow } from '../components/molecules/AuctionPhaseRow';
import { AuctionSchedule } from '../components/molecules/AuctionSchedule';
import { Card } from '../components/molecules/Card';
import { DataState } from '../components/molecules/DataState';
import { getManagedAuctions } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { auctionManagementPath } from '../utils/auctionForm';
export function ManagementPage() {
  const result = useAsyncData('auctions', getManagedAuctions);
  return (
    <>
      <PageHeading>Manage auctions</PageHeading>
      <div className="stack">
        <div className="button-row">
          <ButtonLink to="/management/auctions/new">Create auction</ButtonLink>
        </div>
        <DataState
          loading={result.isLoading}
          error={result.error}
          retry={result.retry}
        >
          <div className="stack">
            {result.data?.length === 0 && <p>No auctions to manage.</p>}
            {result.data?.map((auction) => (
              <Card key={auction.id} title={auction.title}>
                <AuctionSchedule auction={auction}>
                  <AuctionPhaseRow auction={auction} staff />
                </AuctionSchedule>
                <p>
                  <Link to={auctionManagementPath(auction.id)}>
                    Manage {auction.title}
                  </Link>
                </p>
              </Card>
            ))}
          </div>
        </DataState>
      </div>
    </>
  );
}
