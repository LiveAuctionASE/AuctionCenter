import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { DataState } from '../components/molecules/DataState';
import { PageNotice } from '../components/molecules/PageNotice';
import { Section } from '../components/molecules/Section';
import { TextAreaField } from '../components/molecules/TextAreaField';
import { ActionForm } from '../components/organisms/ActionForm';
import { AuctionDetailsSection } from '../components/organisms/AuctionDetailsSection';
import { ClosingScheduleSection } from '../components/organisms/ClosingScheduleSection';
import { PublicationSection } from '../components/organisms/PublicationSection';
import { RegistrationReview } from '../components/organisms/RegistrationReview';
import { DisputeReview } from '../components/organisms/DisputeReview';
import {
  getManagedAuctions,
  getManagedLots,
  getRegistrations,
  getDisputes,
  getManagementTerms,
  getPublicationCheck,
  saveTerms,
} from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import type { AuctionTerms, ManagedAuction } from '../types/access';
import { requiredValue, textValue } from '../utils/form';
async function loadManagement(id: string) {
  const [auctions, lots, registrations, disputes, terms] = await Promise.all([
    getManagedAuctions(),
    getManagedLots(id),
    getRegistrations(id),
    getDisputes(id),
    getManagementTerms(id),
  ]);
  const auction = auctions.find((item) => item.id === id);
  // Only drafts can be published; the backend checks what is still missing.
  const check =
    auction?.status === 'draft' ? await getPublicationCheck(id) : null;
  return { auction, lots, registrations, disputes, terms, check };
}
export function ManageAuctionPage() {
  const { auctionId = '' } = useParams();
  const result = useAsyncData(auctionId, loadManagement);
  const [notice, setNotice] = useState<string>();
  const [outdated, setOutdated] = useState(false);
  const data = result.data;
  // Saving, publishing or checking again loads everything again, so the
  // status, schedule and publication checks are the backend's current ones.
  // The forms stay on the page, so entries that were not saved are kept.
  async function refresh(message?: string) {
    setNotice(message);
    const loaded = await result.refresh();
    setOutdated(!loaded);
    return loaded;
  }
  return (
    <>
      <Link to="/management">Back to management</Link>
      <PageHeading>{data?.auction?.title ?? 'Manage auction'}</PageHeading>
      <PageNotice />
      {notice && <Alert tone="success" title={notice} />}
      {outdated && (
        <Alert
          tone="error"
          title="This page could not be updated"
          onRetry={() => void refresh(notice)}
        >
          It may not show the latest changes.
        </Alert>
      )}
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        {data && !data.auction && <p>Auction not found.</p>}
        {data?.auction && (
          <>
            <AuctionDetailsSection auction={data.auction} />
            <TermsSection
              auction={data.auction}
              terms={data.terms}
              onSaved={() => refresh()}
            />
            <ClosingScheduleSection
              auction={data.auction}
              lots={data.lots}
              onSaved={() => refresh()}
            />
            {data.check && (
              <PublicationSection
                auctionId={auctionId}
                check={data.check}
                onPublished={() =>
                  refresh('Auction published. It and its lots are now public.')
                }
                onCheckAgain={() => refresh()}
              />
            )}
            <Section title="Bidder registrations">
              <div className="stack">
                {data.registrations.length === 0 && (
                  <p>No registrations yet.</p>
                )}
                {data.registrations.map((registration) => (
                  <RegistrationReview
                    key={registration.id}
                    auctionId={auctionId}
                    registration={registration}
                    onSaved={result.retry}
                  />
                ))}
              </div>
            </Section>
            <Section title="Disputes">
              <div className="stack">
                {data.disputes.length === 0 && <p>No disputes.</p>}
                {data.disputes.map((dispute) => (
                  <DisputeReview
                    key={dispute.id}
                    auctionId={auctionId}
                    dispute={dispute}
                    onSaved={result.retry}
                  />
                ))}
              </div>
            </Section>
          </>
        )}
      </DataState>
    </>
  );
}

function TermsSection({
  auction,
  terms,
  onSaved,
}: {
  auction: ManagedAuction;
  terms: AuctionTerms | null;
  onSaved: () => Promise<unknown>;
}) {
  return (
    <Section title="Auction terms">
      {auction.status === 'draft' ? (
        <ActionForm
          label="Auction terms"
          submitLabel="Save terms"
          successMessage="Auction terms saved."
          validate={(form) => ({ text: requiredValue(form, 'text') })}
          action={async (form) => {
            await saveTerms(auction.id, textValue(form, 'text'));
            await onSaved();
          }}
        >
          {(errors) => (
            <TextAreaField
              name="text"
              label="Terms"
              defaultValue={terms?.text}
              error={errors.text}
              required
            />
          )}
        </ActionForm>
      ) : (
        <p className="terms-text">{terms?.text ?? 'No terms available.'}</p>
      )}
    </Section>
  );
}
