import type { ManagedAuction } from '../../types/access';
import { auctionManagementPath } from '../../utils/auctionForm';
import { auctionLifecycle, lifecycleLabels } from '../../utils/lifecycle';
import { ButtonLink } from '../atoms/Button';
import { StatusBadge } from '../atoms/StatusBadge';
import { AuctionSchedule } from './AuctionSchedule';
import { Card } from './Card';

// The badge shows the lifecycle the backend sends (Draft, Published, Open,
// Closing or Closed).
export function ManagedAuctionCard({ auction }: { auction: ManagedAuction }) {
  const lifecycle = auctionLifecycle(auction);
  return (
    <Card
      title={auction.title}
      variant="panel"
      className="managed-auction-card"
    >
      <div className="managed-auction-content">
        <div className="stack">
          <StatusBadge
            tone={lifecycle === 'published' ? 'success' : lifecycle}
            dot={lifecycle !== 'draft' && lifecycle !== 'closed'}
          >
            {lifecycleLabels[lifecycle]}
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
