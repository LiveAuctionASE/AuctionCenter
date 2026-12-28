import { useState } from 'react';
import type { CatalogueLot, ManagedAuction } from '../../types/access';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { CatalogueLotCard } from '../molecules/CatalogueLotCard';
import { EmptyState } from '../molecules/EmptyState';
import { SelectField } from '../molecules/SelectField';
import { SummaryStat } from '../molecules/SummaryStat';

type Filter = 'all' | CatalogueLot['status'];

export function CatalogueLots({
  lots,
  auctions,
  onEdit,
  onCreate,
}: {
  lots: CatalogueLot[];
  auctions: ManagedAuction[];
  onEdit: (id: string) => void;
  onCreate: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const published = lots.filter((lot) => lot.status === 'published').length;
  const draft = lots.filter((lot) => lot.status === 'draft').length;
  const ready = lots.filter((lot) => lot.status === 'ready').length;
  const visible = lots.filter(
    (lot) => filter === 'all' || lot.status === filter,
  );
  const auctionCount = new Set(lots.map((lot) => lot.auctionId)).size;
  return (
    <div className="catalogue-lots stack">
      <dl className="summary-grid" aria-label="Lot summary">
        <SummaryStat
          label="Total lots"
          value={lots.length}
          icon="list"
          description={`Across ${auctionCount} ${auctionCount === 1 ? 'auction' : 'auctions'}`}
        />
        <SummaryStat
          label="Drafts"
          value={draft}
          icon="pencil"
          tone="warning"
          description="Still being prepared"
        />
        <SummaryStat
          label="Ready for publication"
          value={ready}
          icon="check"
          description="Awaiting auction publication"
        />
        <SummaryStat
          label="Published"
          value={published}
          icon="check"
          tone="success"
          description="Live in your catalogue"
        />
      </dl>
      <div className="catalogue-list-toolbar">
        <h2>Your lots</h2>
        <SelectField
          label="Filter by status"
          value={filter}
          onChange={(event) => setFilter(event.target.value as Filter)}
        >
          <option value="all">All lots</option>
          <option value="draft">Drafts</option>
          <option value="ready">Ready for publication</option>
          <option value="published">Published</option>
        </SelectField>
      </div>
      <div className="catalogue-lot-grid">
        {visible.length === 0 && (
          <EmptyState
            title={
              lots.length === 0 ? 'No lots yet.' : 'No lots with this status.'
            }
            action={
              lots.length === 0 ? (
                <Button onClick={onCreate}>Create lot</Button>
              ) : undefined
            }
          >
            {lots.length === 0
              ? 'Create your first lot to get started.'
              : 'Choose another status to see more lots.'}
          </EmptyState>
        )}
        {visible.map((lot) => (
          <CatalogueLotCard
            key={lot.id}
            lot={lot}
            auctionTitle={
              auctions.find((auction) => auction.id === lot.auctionId)?.title
            }
            onEdit={() => onEdit(lot.id)}
          />
        ))}
      </div>
      {lots.length > 0 && (
        <p className="catalogue-list-hint">
          <Icon name="lock" />
          Published lots are read-only. Draft and ready lots can be edited
          before publication.
        </p>
      )}
    </div>
  );
}
