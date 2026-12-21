import { Link } from 'react-router';
import type { CatalogueLot } from '../../types/access';
import { mainPhotoOf } from '../../utils/lotPhotos';
import { formatPrice } from '../../utils/format';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { LotImage } from '../atoms/LotImage';
import { LotStatusBadge } from './LotStatusBadge';
import { Card } from './Card';

export function CatalogueLotCard({
  lot,
  auctionTitle,
  onEdit,
}: {
  lot: CatalogueLot;
  auctionTitle?: string;
  onEdit: () => void;
}) {
  const published = lot.status === 'published';
  const image =
    mainPhotoOf(lot.photos ?? [], lot.mainPhotoId)?.url ?? lot.imageUrl;
  return (
    <Card
      title={
        <>
          <span className="visually-hidden">{lot.lotNumber}. </span>
          {lot.title}
        </>
      }
      headingLevel={3}
      variant="panel"
      className={`preparation-lot-card preparation-lot-${lot.status}`}
      media={
        <>
          <div className="preparation-lot-media">
            {image ? (
              <LotImage src={image} alt={lot.title} />
            ) : (
              <div
                className="preparation-lot-placeholder"
                role="img"
                aria-label={lot.title}
              >
                <Icon name="image" />
              </div>
            )}
            <LotStatusBadge status={lot.status} />
          </div>
          <p className="preparation-lot-number">
            Lot {String(lot.lotNumber).padStart(3, '0')}
          </p>
        </>
      }
    >
      {auctionTitle && (
        <p className="preparation-lot-auction">{auctionTitle}</p>
      )}
      <dl className="preparation-lot-estimate">
        <dt>Estimate</dt>
        <dd>
          {lot.estimateLow > 0 && lot.estimateHigh > 0
            ? `${formatPrice(lot.estimateLow)} – ${formatPrice(lot.estimateHigh)}`
            : 'Not set'}
        </dd>
      </dl>
      <footer className="preparation-lot-actions">
        <span>
          <Icon name={published ? 'lock' : 'pencil'} />
          {published ? 'Published · Read-only' : 'Continue preparing'}
        </span>
        {published ? (
          <Link
            to={`/auctions/${encodeURIComponent(lot.auctionId)}/lots/${encodeURIComponent(lot.id)}`}
            aria-label={`View ${lot.title}`}
          >
            View
            <Icon name="arrow" />
          </Link>
        ) : (
          <Button
            variant="secondary"
            aria-label={`Edit lot ${lot.title}`}
            onClick={onEdit}
          >
            Edit lot
            <Icon name="arrow" />
          </Button>
        )}
      </footer>
    </Card>
  );
}
