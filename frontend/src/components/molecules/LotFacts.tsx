import { Link } from 'react-router';
import type { Auction, Lot } from '../../types/auction';
import {
  formatDateTime,
  formatPrice,
  formatPriceRange,
} from '../../utils/format';
import { lotPhase, lotPhaseLabels } from '../../utils/lifecycle';
import { StatusBadge } from '../atoms/StatusBadge';
// The public facts of a lot. Only known public fields are shown, so a reserve
// price is never displayed, even if a response contained one.
export function LotFacts({ lot, auction }: { lot: Lot; auction: Auction }) {
  const phase = lotPhase(lot, auction);
  const { estimateLow, estimateHigh } = lot;
  return (
    <dl className="details">
      <dt>Auction</dt>
      <dd>
        <Link to={`/auctions/${encodeURIComponent(auction.id)}`}>
          {auction.title}
        </Link>
      </dd>
      <dt>Status</dt>
      <dd>
        <StatusBadge tone={phase}>{lotPhaseLabels[phase]}</StatusBadge>
      </dd>
      <dt>Starting price</dt>
      <dd>{formatPrice(lot.startingPrice)}</dd>
      {estimateLow !== undefined && estimateHigh !== undefined && (
        <>
          <dt>Estimate</dt>
          <dd>{formatPriceRange(estimateLow, estimateHigh)}</dd>
        </>
      )}
      <dt>Closes</dt>
      <dd>
        <time dateTime={lot.closesAt}>{formatDateTime(lot.closesAt)}</time>
      </dd>
    </dl>
  );
}
