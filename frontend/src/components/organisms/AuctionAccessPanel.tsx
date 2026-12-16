import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../hooks/useAuth';
import { useAsyncData } from '../../hooks/useAsyncData';
import {
  getTerms,
  getRegistration,
  getMyDisputes,
  registerForAuction,
} from '../../services/accessService';
import { hasRole } from '../../utils/access';
import { canBid } from '../../utils/bidding';
import { Button } from '../atoms/Button';
import { CheckboxField } from '../molecules/CheckboxField';
import { DataState } from '../molecules/DataState';
import { Section } from '../molecules/Section';
import { ActionForm } from './ActionForm';
import { BidForm } from './BidForm';
import { BidderDisputes } from './BidderDisputes';
export function AuctionAccessPanel({
  auctionId,
  lot,
}: {
  auctionId: string;
  lot?: { id: string; startingPrice: number };
}) {
  const { user, status } = useAuth();
  const bidder = hasRole(user, ['bidder']);
  const load = useCallback(async () => {
    const [terms, registration, disputes] = await Promise.all([
      getTerms(auctionId),
      bidder ? getRegistration(auctionId) : null,
      bidder ? getMyDisputes(auctionId) : [],
    ]);
    return { terms, registration, disputes };
  }, [auctionId, bidder]);
  const result = useAsyncData(
    `${auctionId}:${user?.id ?? 'guest'}:${status}`,
    load,
  );
  return (
    <Section title="Auction registration">
      <DataState
        loading={result.isLoading || status === 'loading'}
        error={result.error}
        retry={result.retry}
      >
        {result.data && (
          <RegistrationContent
            auctionId={auctionId}
            data={result.data}
            lot={lot}
            refresh={result.retry}
          />
        )}
      </DataState>
    </Section>
  );
}

type AccessData = {
  terms: import('../../types/access').AuctionTerms;
  registration: import('../../types/access').AuctionRegistration | null;
  disputes: import('../../types/access').Dispute[];
};
type ContentProps = {
  auctionId: string;
  data: AccessData;
  lot?: { id: string; startingPrice: number };
  refresh: () => void;
};
function RegistrationContent(props: ContentProps) {
  const { user } = useAuth();
  const { auctionId, data } = props;
  return (
    <>
      <h3>Auction terms</h3>
      <p className="terms-text">{data.terms.text}</p>
      <p>Terms version: {data.terms.version}</p>
      {!user && (
        <p>
          <Link
            to={`/login?returnTo=${encodeURIComponent(`/auctions/${auctionId}`)}`}
          >
            Log in
          </Link>{' '}
          or{' '}
          <Link
            to={`/register?returnTo=${encodeURIComponent(`/auctions/${auctionId}`)}`}
          >
            create an account
          </Link>{' '}
          to register for this auction.
        </p>
      )}
      {user && !hasRole(user, ['bidder']) && (
        <p>
          A bidder role is required to register or bid. Contact an administrator
          about account access.
        </p>
      )}
      {hasRole(user, ['bidder']) ? (
        <BidderAccess {...props} />
      ) : (
        props.lot && <Button disabled>Place bid</Button>
      )}
    </>
  );
}
function BidderAccess({ auctionId, data, lot, refresh }: ContentProps) {
  const { user } = useAuth();
  const approved = canBid(user, data.registration, data.terms);
  const outdated =
    !!data.registration &&
    data.registration.termsVersion !== data.terms.version;
  const canRegister = !data.registration || outdated;
  return (
    <>
      {data.registration && (
        <>
          <p>
            Registration status: <strong>{data.registration.status}</strong>
          </p>
          <p>{data.registration.reason}</p>
        </>
      )}
      {outdated && (
        <p>
          The terms have changed. Accept the current terms and request approval
          again.
        </p>
      )}
      {canRegister && (
        <ActionForm
          label="Register for auction"
          submitLabel="Request approval"
          validate={(form) => ({
            accepted:
              form.get('accepted') === 'on'
                ? undefined
                : 'Accept the auction terms before registering.',
          })}
          action={async () => {
            await registerForAuction(auctionId, data.terms.version);
            refresh();
          }}
        >
          {(errors) => (
            <CheckboxField
              name="accepted"
              label="I accept this auction’s terms"
              error={errors.accepted}
              required
            />
          )}
        </ActionForm>
      )}
      <p>
        {approved
          ? 'You are approved to bid in this auction.'
          : 'You cannot bid until your registration for this auction is approved under the current terms.'}
      </p>
      {lot &&
        (approved ? (
          <BidForm lotId={lot.id} minimum={lot.startingPrice} />
        ) : (
          <Button disabled>Place bid</Button>
        ))}
      <Button variant="secondary" onClick={refresh}>
        Refresh approval status
      </Button>
      {data.registration && (
        <BidderDisputes
          auctionId={auctionId}
          disputes={data.disputes}
          onSaved={refresh}
        />
      )}
    </>
  );
}
