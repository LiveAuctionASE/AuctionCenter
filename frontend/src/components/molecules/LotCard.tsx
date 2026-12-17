import { Link } from 'react-router';
import type { Lot } from '../../types/auction';
import { formatDateTime, formatPrice } from '../../utils/format';
import { LotImage } from '../atoms/LotImage';
import { Card } from './Card';

type LotCardProps = {
  lot: Lot;
  // Shown where lots from several auctions are listed together.
  auctionTitle?: string;
};

export function LotCard({ lot, auctionTitle }: LotCardProps) {
  const path = `/auctions/${encodeURIComponent(lot.auctionId)}/lots/${encodeURIComponent(lot.id)}`;
  return (
    <Card
      headingLevel={3}
      media={<LotImage src={lot.imageUrl} alt={lot.title} />}
      title={<Link to={path}>{lot.title}</Link>}
    >
      <dl className="details">
        {auctionTitle && (
          <>
            <dt>Auction</dt>
            <dd>{auctionTitle}</dd>
          </>
        )}
        <dt>Lot</dt>
        <dd>{lot.lotNumber}</dd>
        <dt>Starting price</dt>
        <dd>{formatPrice(lot.startingPrice)}</dd>
        <dt>Closes</dt>
        <dd>
          <time dateTime={lot.closesAt}>{formatDateTime(lot.closesAt)}</time>
        </dd>
      </dl>
    </Card>
  );
}
