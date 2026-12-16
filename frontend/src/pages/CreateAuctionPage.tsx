import { Link, useNavigate } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { AuctionEditor } from '../components/organisms/AuctionEditor';
import { auctionManagementPath } from '../utils/auctionForm';
export function CreateAuctionPage() {
  const navigate = useNavigate();
  return (
    <>
      <Link to="/management" className="back-link">
        Back to management
      </Link>
      <PageHeading>Create auction</PageHeading>
      <p>New auctions are saved as drafts, so you can change them later.</p>
      <AuctionEditor
        onSaved={(auction) =>
          navigate(auctionManagementPath(auction.id), {
            state: { notice: 'Draft auction created.' },
          })
        }
      />
    </>
  );
}
