import { useSearchParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { EmptyState } from '../components/molecules/EmptyState';
import { CatalogFilters } from '../components/organisms/CatalogFilters';
import { CatalogResults } from '../components/organisms/CatalogResults';
import { useAsyncData } from '../hooks/useAsyncData';
import { getAuctions } from '../services/auctionService';
import { apiErrorMessage } from '../utils/apiError';
import {
  defaultFilters,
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
  const auctionsFailed =
    !auctions.isLoading && (auctions.error !== undefined || !auctions.data);
  const apply = (next: Filters) => {
    const nextParams = new URLSearchParams(filterParams(next));
    // The same search again adds no extra Back step.
    if (nextParams.toString() !== params.toString()) setParams(nextParams);
  };
  return (
    <>
      <PageHeading>Search lots</PageHeading>
      <p>Find lots in all public auctions.</p>
      {auctionsFailed && (
        <Alert
          tone="error"
          title="Could not load the auction list"
          onRetry={auctions.retry}
        >
          <p>{apiErrorMessage(auctions.error)}</p>
          <p>You can still search lots in all auctions.</p>
        </Alert>
      )}
      <CatalogFilters
        applied={filters}
        auctions={auctions.data}
        auctionsFailed={auctionsFailed}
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
          onShowAll={() => apply(defaultFilters)}
        />
      )}
    </>
  );
}
