import type { ManagedAuction } from '../../types/access';
import { auctionManagementPath } from '../../utils/auctionForm';
import { ButtonLink } from '../atoms/Button';
import { AuctionPhaseRow } from '../molecules/AuctionPhaseRow';
import { AuctionSchedule } from '../molecules/AuctionSchedule';
import { Section } from '../molecules/Section';
export function AuctionDetailsSection({
  auction,
}: {
  auction: ManagedAuction;
}) {
  return (
    <Section title="Auction details">
      <p className="terms-text">{auction.description}</p>
      <AuctionSchedule auction={auction}>
        <AuctionPhaseRow auction={auction} staff />
      </AuctionSchedule>
      {auction.status === 'draft' && (
        <p>
          <ButtonLink
            variant="secondary"
            to={`${auctionManagementPath(auction.id)}/edit`}
          >
            Edit details
          </ButtonLink>
        </p>
      )}
    </Section>
  );
}
