import { Link, useParams } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';
import { DataState } from '../components/molecules/DataState';
import { PageNotice } from '../components/molecules/PageNotice';
import { Section } from '../components/molecules/Section';
import { TextAreaField } from '../components/molecules/TextAreaField';
import { ActionForm } from '../components/organisms/ActionForm';
import { AuctionDetailsSection } from '../components/organisms/AuctionDetailsSection';
import { RegistrationReview } from '../components/organisms/RegistrationReview';
import { DisputeReview } from '../components/organisms/DisputeReview';
import {
  getManagedAuctions,
  getRegistrations,
  getDisputes,
  getManagementTerms,
  saveTerms,
  publishAuction,
} from '../services/accessService';
import { useAsyncData } from '../hooks/useAsyncData';
import { requiredValue, textValue } from '../utils/form';
async function loadManagement(id: string) {
  const [auctions, registrations, disputes, terms] = await Promise.all([
    getManagedAuctions(),
    getRegistrations(id),
    getDisputes(id),
    getManagementTerms(id),
  ]);
  return {
    auction: auctions.find((auction) => auction.id === id),
    registrations,
    disputes,
    terms,
  };
}
export function ManageAuctionPage() {
  const { auctionId = '' } = useParams();
  const result = useAsyncData(auctionId, loadManagement);
  const data = result.data;
  return (
    <>
      <Link to="/management">Back to management</Link>
      <PageHeading>{data?.auction?.title ?? 'Manage auction'}</PageHeading>
      <PageNotice />
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        {data && !data.auction && <p>Auction not found.</p>}
        {data?.auction && (
          <>
            <p>Status: {data.auction.status}</p>
            <AuctionDetailsSection auction={data.auction} />
            <Section title="Auction terms">
              {data.auction.status === 'draft' ? (
                <ActionForm
                  label="Auction terms"
                  submitLabel="Save terms"
                  validate={(form) => ({ text: requiredValue(form, 'text') })}
                  action={async (form) => {
                    await saveTerms(auctionId, textValue(form, 'text'));
                    result.retry();
                  }}
                >
                  {(errors) => (
                    <TextAreaField
                      name="text"
                      label="Terms"
                      defaultValue={data.terms?.text}
                      error={errors.text}
                      required
                    />
                  )}
                </ActionForm>
              ) : (
                <p className="terms-text">
                  {data.terms?.text ?? 'No terms available.'}
                </p>
              )}
            </Section>
            {data.auction.status === 'draft' && (
              <Section title="Publish auction">
                <p>
                  Publishing makes prepared lots available to bidders. The
                  server checks that terms and lots are ready.
                </p>
                <ActionForm
                  label="Publish auction"
                  submitLabel="Publish auction"
                  action={async () => {
                    await publishAuction(auctionId);
                    result.retry();
                  }}
                />
              </Section>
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
