import type { Auction } from '../../types/auction';
import {
  auctionLifecycle,
  lifecycleLabels,
  publicLifecycleLabels,
} from '../../utils/lifecycle';
import { StatusBadge } from '../atoms/StatusBadge';
// A "Status" row for an AuctionSchedule list. Staff see the lifecycle names
// (Draft, Published, Open, Closing, Closed); visitors see Upcoming, Open for
// bidding, Closing or Ended.
export function AuctionPhaseRow({
  auction,
  staff = false,
}: {
  auction: Pick<Auction, 'startsAt' | 'endsAt' | 'status' | 'lifecycle'>;
  staff?: boolean;
}) {
  const lifecycle = auctionLifecycle(auction);
  const labels = staff ? lifecycleLabels : publicLifecycleLabels;
  return (
    <>
      <dt>Status</dt>
      <dd>
        <StatusBadge tone={lifecycle}>{labels[lifecycle]}</StatusBadge>
      </dd>
    </>
  );
}
