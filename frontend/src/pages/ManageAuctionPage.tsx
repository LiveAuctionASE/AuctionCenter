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
  const data = result.data;
  // Saving or publishing reloads everything, so the status, schedule and
  // publication checks shown are the backend's current ones.
  const reload = (message?: string) => {
    setNotice(message);
    result.retry();
  };
  return (
    <>
      <Link to="/management">Back to management</Link>
      <PageHeading>{data?.auction?.title ?? 'Manage auction'}</PageHeading>
      <PageNotice />
      {notice && <Alert tone="success" title={notice} />}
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
              onSaved={() => reload('Auction terms saved.')}
            />
            <ClosingScheduleSection
              auction={data.auction}
              lots={data.lots}
              onSaved={() =>
                reload('Closing schedule saved. The lot closing times changed.')
              }
            />
            {data.check && (
              <PublicationSection
                auctionId={auctionId}
                check={data.check}
                onPublished={() =>
                  reload('Auction published. It and its lots are now public.')
                }
                onCheckAgain={() => reload()}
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
  onSaved: () => void;
}) {
  return (
    <Section title="Auction terms">
      {auction.status === 'draft' ? (
        <ActionForm
          label="Auction terms"
          submitLabel="Save terms"
          validate={(form) => ({ text: requiredValue(form, 'text') })}
          action={async (form) => {
            await saveTerms(auction.id, textValue(form, 'text'));
            onSaved();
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
