import { useSearchParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { EmptyState } from '../components/molecules/EmptyState';
import { CatalogFilters } from '../components/organisms/CatalogFilters';
import { CatalogResults } from '../components/organisms/CatalogResults';
import { useAsyncData } from '../hooks/useAsyncData';
import { getAuctions } from '../services/auctionService';
import {
  filterErrors,
  filterParams,
  hasFilterErrors,
  readFilters,
  type CatalogFilters as Filters,
} from '../utils/catalogSearch';
// Everything the visitor chooses is kept in the address, so reloading,
// sharing the link and Back/Forward show the same search.
export function LotSearchPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters((name) => params.get(name));
  // The auction list only fills the filter; search works without it.
  const auctions = useAsyncData('all', getAuctions);
  const apply = (next: Filters) => setParams(filterParams(next));
  return (
    <>
      <PageHeading>Search lots</PageHeading>
      <p>Find lots in all public auctions.</p>
      <CatalogFilters
        applied={filters}
        auctions={auctions.data}
        onApply={apply}
      />
      {hasFilterErrors(filterErrors(filters)) ? (
        <EmptyState title="Check the price range">
          <p>Correct the prices above to see matching lots.</p>
        </EmptyState>
      ) : (
        <CatalogResults
          filters={filters}
          auctions={auctions.data}
          onShowAll={() => setParams({})}
        />
      )}
    </>
  );
}
