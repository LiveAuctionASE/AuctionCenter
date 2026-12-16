import type { Auction } from '../../types/auction';
import { useAsyncData } from '../../hooks/useAsyncData';
import { searchLots } from '../../services/auctionService';
import { apiErrorMessage } from '../../utils/apiError';
import type { CatalogFilters } from '../../utils/catalogSearch';
import { Button } from '../atoms/Button';
import { Spinner } from '../atoms/Spinner';
import { Alert } from '../molecules/Alert';
import { EmptyState } from '../molecules/EmptyState';
import { LotCard } from '../molecules/LotCard';
import { Section } from '../molecules/Section';
function loadLots(key: string) {
  return searchLots(JSON.parse(key) as CatalogFilters);
}
function countText(count: number) {
  if (count === 0) return 'No lots found.';
  return count === 1 ? '1 lot found.' : `${count} lots found.`;
}
export function CatalogResults({
  filters,
  auctions,
  onShowAll,
}: {
  filters: CatalogFilters;
  auctions?: Auction[];
  onShowAll: () => void;
}) {
  const { data, error, isLoading, retry } = useAsyncData(
    JSON.stringify(filters),
    loadLots,
  );
  const failed = !isLoading && (error !== undefined || !data);
  const titles = new Map(auctions?.map((item) => [item.id, item.title]));
  return (
    <Section title="Results">
      {/* Stays on the page, so screen readers hear each new count. */}
      <p className="results-status" role="status">
        {isLoading && <Spinner />}
        {isLoading ? 'Searching lots…' : data && countText(data.length)}
      </p>
      {failed && (
        <Alert tone="error" title="Could not load lots" onRetry={retry}>
          <p>{apiErrorMessage(error)}</p>
        </Alert>
      )}
      {data?.length === 0 && (
        <EmptyState
          title="No lots match your search"
          action={
            <Button variant="secondary" onClick={onShowAll}>
              Show all lots
            </Button>
          }
        >
          <p>Try other words, a wider price range or another auction.</p>
        </EmptyState>
      )}
      {data && data.length > 0 && (
        <div className="card-grid">
          {data.map((lot) => (
            <LotCard
              key={lot.id}
              lot={lot}
              auctionTitle={titles.get(lot.auctionId)}
            />
          ))}
        </div>
      )}
    </Section>
  );
}
