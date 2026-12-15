import { Link } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Card } from '../components/molecules/Card';
import { DataState } from '../components/molecules/DataState';
import { getManagedAuctions } from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
export function ManagementPage() {
  const result = useAsyncData('auctions', getManagedAuctions);
  return (
    <>
      <PageHeading>Manage auctions</PageHeading>
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        <div className="stack">
          {result.data?.length === 0 && <p>No auctions to manage.</p>}
          {result.data?.map((auction) => (
            <Card key={auction.id} title={auction.title}>
              <p>{auction.status}</p>
              <Link
                to={`/management/auctions/${encodeURIComponent(auction.id)}`}
              >
                Manage {auction.title}
              </Link>
            </Card>
          ))}
        </div>
      </DataState>
    </>
  );
}
