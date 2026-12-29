import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '../components/molecules/PageHeader';
import { Button } from '../components/atoms/Button';
import { Alert } from '../components/molecules/Alert';
import { Section } from '../components/molecules/Section';
import { DataState } from '../components/molecules/DataState';
import { EmptyState } from '../components/molecules/EmptyState';
import { TabList, TabPanel } from '../components/molecules/TabList';
import { Icon } from '../components/atoms/Icon';
import { CatalogueLots } from '../components/organisms/CatalogueLots';
import { LotEditor } from '../components/organisms/LotEditor';
import {
  getCatalogueLots,
  getCatalogueAuctions,
} from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
async function loadCatalogue() {
  const [lots, auctions] = await Promise.all([
    getCatalogueLots(),
    getCatalogueAuctions(),
  ]);
  return { lots, auctions };
}
export function CataloguePage() {
  const result = useAsyncData('catalogue', loadCatalogue);
  const catalogue = result.data ?? { lots: [], auctions: [] };
  const draftAuctions = catalogue.auctions.filter(
    (auction) => auction.status === 'draft',
  );
  // The lot being edited is in the address, so it opens again after a reload
  // or a new login.
  const [search, setSearch] = useSearchParams();
  const selected = catalogue.lots.find(
    (lot) => lot.id === search.get('lot') && lot.status !== 'published',
  );
  const activeTab = search.get('tab') === 'lots' ? 'lots' : 'form';
  function switchTab(tab: string) {
    const next = new URLSearchParams(search);
    if (tab === 'lots') next.set('tab', 'lots');
    else next.delete('tab');
    setSearch(next);
  }
  // Kept here because reloading the lists replaces the editor and its message.
  const [saved, setSaved] = useState(false);
  function select(id?: string) {
    setSearch(id ? { lot: id } : {});
    setSaved(false);
  }
  // Wait for the form tab to be visible before focusing it. Reopening the same
  // lot keeps its mounted editor and unsaved changes.
  const editorRef = useRef<HTMLDivElement>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string }>();
  const handledRequest = useRef<object>(undefined);
  useEffect(() => {
    const editor = editorRef.current;
    if (activeTab !== 'form') return;
    if (!focusRequest || handledRequest.current === focusRequest) return;
    if (!editor || selected?.id !== focusRequest.id) return;
    handledRequest.current = focusRequest;
    editor.scrollIntoView({ block: 'start' });
    editor
      .querySelector<HTMLElement>('select, input, textarea')
      ?.focus({ preventScroll: true });
  }, [activeTab, focusRequest, selected?.id]);
  function edit(id: string) {
    select(id);
    setFocusRequest({ id });
  }
  return (
    <div className="settings-page">
      <PageHeader
        title="Prepare lots"
        description="Create and prepare lots for draft auctions. Review their details and mark them ready for publication."
      />
      {saved && <Alert tone="success" title="Lot saved." />}
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        <TabList
          id="catalogue"
          label="Lot preparation"
          value={activeTab}
          onChange={switchTab}
          tabs={[
            {
              id: 'form',
              label: (
                <>
                  <Icon name={selected ? 'pencil' : 'plus'} />
                  {selected ? 'Edit lot' : 'Create lot'}
                </>
              ),
            },
            {
              id: 'lots',
              label: (
                <>
                  <Icon name="layers" />
                  Lots<span className="tab-count">{catalogue.lots.length}</span>
                </>
              ),
            },
          ]}
        />
        <TabPanel id="catalogue" tab="form" active={activeTab === 'form'}>
          <div ref={editorRef} className="lot-editor-section">
            {draftAuctions.length > 0 ? (
              <LotEditor
                key={selected?.id ?? 'new'}
                lot={selected}
                auctions={draftAuctions}
                lots={catalogue.lots}
                onCancel={() => (selected ? select() : switchTab('lots'))}
                onSaved={() => {
                  setSearch({ tab: 'lots' });
                  setSaved(true);
                  result.retry();
                }}
              />
            ) : (
              <Section title="Create lot" variant="panel">
                <EmptyState title="No draft auctions are available for preparation.">
                  Lots can only be prepared in a draft auction.
                </EmptyState>
                {selected && (
                  <Button variant="secondary" onClick={() => select()}>
                    Cancel editing
                  </Button>
                )}
              </Section>
            )}
          </div>
        </TabPanel>
        <TabPanel id="catalogue" tab="lots" active={activeTab === 'lots'}>
          <CatalogueLots
            lots={catalogue.lots}
            auctions={catalogue.auctions}
            onEdit={edit}
            onCreate={() => select()}
          />
        </TabPanel>
      </DataState>
    </div>
  );
}
