import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Button } from '../components/atoms/Button';
import { LotImage } from '../components/atoms/LotImage';
import { Alert } from '../components/molecules/Alert';
import { Card } from '../components/molecules/Card';
import { Section } from '../components/molecules/Section';
import { DataState } from '../components/molecules/DataState';
import { LotEditor } from '../components/organisms/LotEditor';
import {
  getCatalogueLots,
  getCatalogueAuctions,
} from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { mainPhotoOf } from '../utils/lotPhotos';
async function loadCatalogue() {
  const [lots, auctions] = await Promise.all([
    getCatalogueLots(),
    getCatalogueAuctions(),
  ]);
  return { lots, auctions };
}
export function CataloguePage() {
  const result = useAsyncData('catalogue', loadCatalogue);
  // The lot being edited is in the address, so it opens again after a reload
  // or a new login.
  const [search, setSearch] = useSearchParams();
  const selected = result.data?.lots.find(
    (lot) => lot.id === search.get('lot') && lot.status !== 'published',
  );
  // Kept here because reloading the lists replaces the editor and its message.
  const [saved, setSaved] = useState(false);
  function select(id?: string) {
    setSearch(id ? { lot: id } : {});
    setSaved(false);
  }
  return (
    <>
      <PageHeading>Prepare lots</PageHeading>
      {saved && <Alert tone="success" title="Lot saved." />}
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        <Section title={selected ? 'Edit lot' : 'Create lot'}>
          {result.data?.auctions.some(
            (auction) => auction.status === 'draft',
          ) ? (
            <LotEditor
              key={selected?.id ?? 'new'}
              lot={selected}
              auctions={result.data.auctions.filter(
                (auction) => auction.status === 'draft',
              )}
              lots={result.data.lots}
              onSaved={() => {
                select();
                setSaved(true);
                result.retry();
              }}
            />
          ) : (
            <p>No draft auctions are available for preparation.</p>
          )}
          {selected && (
            <Button variant="secondary" onClick={() => select()}>
              Cancel editing
            </Button>
          )}
        </Section>
        <Section title="Lots">
          <div className="card-grid">
            {result.data?.lots.length === 0 && <p>No lots yet.</p>}
            {result.data?.lots.map((lot) => (
              <Card
                key={lot.id}
                title={`${lot.lotNumber}. ${lot.title}`}
                media={
                  <LotImage
                    src={mainPhotoOf(lot.photos ?? [], lot.mainPhotoId)?.url}
                    alt={lot.title}
                  />
                }
              >
                <p>{lot.status}</p>
                {lot.status !== 'published' && (
                  <Button variant="secondary" onClick={() => select(lot.id)}>
                    Edit {lot.title}
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </Section>
      </DataState>
    </>
  );
}
