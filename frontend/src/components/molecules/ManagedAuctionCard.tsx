import type { ManagedAuction } from '../../types/access';
import { auctionManagementPath } from '../../utils/auctionForm';
import { ButtonLink } from '../atoms/Button';
import { StatusBadge } from '../atoms/StatusBadge';
import { AuctionSchedule } from './AuctionSchedule';
import { Card } from './Card';

export function ManagedAuctionCard({ auction }: { auction: ManagedAuction }) {
  return (
    <Card
      title={auction.title}
      variant="panel"
      className="managed-auction-card"
    >
      <div className="managed-auction-content">
        <div className="stack">
          <StatusBadge
            tone={auction.status === 'published' ? 'success' : 'neutral'}
            dot={auction.status === 'published'}
          >
            {auction.status === 'published'
              ? 'Published'
              : auction.status === 'closed'
                ? 'Closed'
                : 'Draft'}
          </StatusBadge>
          <p className="page-description">{auction.description}</p>
        </div>
        <AuctionSchedule auction={auction} />
      </div>
      <div className="panel-actions">
        <ButtonLink
          variant="secondary"
          to={auctionManagementPath(auction.id)}
          aria-label={`Manage ${auction.title}`}
        >
          Manage
        </ButtonLink>
      </div>
    </Card>
  );
}
