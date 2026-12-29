import type { ReactNode } from 'react';
import type { Auction } from '../../types/auction';
import { formatDateTime } from '../../utils/format';
// children adds rows (dt and dd) before the times, such as the status.
export function AuctionSchedule({
  auction,
  children,
}: {
  auction: Pick<Auction, 'startsAt' | 'endsAt'>;
  children?: ReactNode;
}) {
  return (
    <dl className="details">
      {children}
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
