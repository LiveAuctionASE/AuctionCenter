import type { Auction } from '../../types/auction';
import { formatDateTime } from '../../utils/format';
export function AuctionSchedule({
  auction,
}: {
  auction: Pick<Auction, 'startsAt' | 'endsAt'>;
}) {
  return (
    <dl className="details">
      <dt>Starts</dt>
      <dd>
        <time dateTime={auction.startsAt}>
          {formatDateTime(auction.startsAt)}
        </time>
      </dd>
      <dt>Ends</dt>
      <dd>
        <time dateTime={auction.endsAt}>{formatDateTime(auction.endsAt)}</time>
      </dd>
    </dl>
  );
}
