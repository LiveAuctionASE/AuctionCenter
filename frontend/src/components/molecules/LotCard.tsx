import { Link } from 'react-router';
import type { Lot } from '../../types/auction';
import { formatDateTime, formatPrice } from '../../utils/format';
import { LotImage } from '../atoms/LotImage';
import { Card } from './Card';

type LotCardProps = {
  lot: Lot;
};

export function LotCard({ lot }: LotCardProps) {
  return (
    <Card
      headingLevel={3}
      media={<LotImage src={lot.imageUrl} alt={lot.title} />}
      title={
        <Link to={`/auctions/${lot.auctionId}/lots/${lot.id}`}>
          {lot.title}
        </Link>
      }
    >
      <dl className="details">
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
