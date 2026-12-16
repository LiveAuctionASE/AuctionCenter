import { Link, useNavigate, useParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { DataState } from '../components/molecules/DataState';
import { AuctionEditor } from '../components/organisms/AuctionEditor';
import { getManagedAuctions } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { auctionManagementPath } from '../utils/auctionForm';
async function loadAuction(id: string) {
  const auctions = await getManagedAuctions();
  return auctions.find((auction) => auction.id === id) ?? null;
}
export function EditAuctionPage() {
  const { auctionId = '' } = useParams();
  const navigate = useNavigate();
  const result = useAsyncData(auctionId, loadAuction);
  const auction = result.data;
  return (
    <>
      <Link to={auctionManagementPath(auctionId)} className="back-link">
        Back to auction
      </Link>
      <PageHeading>Edit auction</PageHeading>
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        {auction === null && <p>Auction not found.</p>}
        {auction && auction.status !== 'draft' && (
          <p>
            Only draft auctions can be edited. This auction is {auction.status}.
          </p>
        )}
        {auction?.status === 'draft' && (
          <AuctionEditor
            auction={auction}
            onSaved={() =>
              navigate(auctionManagementPath(auctionId), {
                state: { notice: 'Auction details saved.' },
              })
            }
          />
        )}
      </DataState>
    </>
  );
}
