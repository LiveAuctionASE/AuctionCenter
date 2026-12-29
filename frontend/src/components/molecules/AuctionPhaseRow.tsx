import type { Auction } from '../../types/auction';
import { auctionPhase, auctionPhaseLabels } from '../../utils/lifecycle';
import { StatusBadge } from '../atoms/StatusBadge';
// A "Status" row for an AuctionSchedule list.
export function AuctionPhaseRow({
  auction,
}: {
  auction: Pick<Auction, 'startsAt' | 'endsAt' | 'status'>;
}) {
  const phase = auctionPhase(auction);
  return (
    <>
      <dt>Status</dt>
      <dd>
        <StatusBadge tone={phase}>{auctionPhaseLabels[phase]}</StatusBadge>
      </dd>
    </>
  );
}
