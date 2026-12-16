import type {
  AuctionRegistration,
  RegistrationStatus,
} from '../../types/access';
import { reviewRegistration } from '../../services/accessService';
import { requiredValue, textValue } from '../../utils/form';
import { Card } from '../molecules/Card';
import { SelectField } from '../molecules/SelectField';
import { TextAreaField } from '../molecules/TextAreaField';
import { ActionForm } from './ActionForm';
export function RegistrationReview({
  auctionId,
  registration,
  onSaved,
}: {
  auctionId: string;
  registration: AuctionRegistration;
  onSaved: () => void;
}) {
  return (
    <Card title={registration.bidderName}>
      <p>
        {registration.bidderEmail} — {registration.status}
      </p>
      <p>
        Accepted terms {registration.termsVersion} at {registration.acceptedAt}
      </p>
      {registration.reason && <p>{registration.reason}</p>}
      <ActionForm
        label={`Review ${registration.bidderEmail}`}
        submitLabel="Save decision"
        validate={(data) => ({
          reason:
            textValue(data, 'status') === 'approved'
              ? undefined
              : requiredValue(data, 'reason'),
        })}
        action={async (data) => {
          await reviewRegistration(
            auctionId,
            registration.id,
            textValue(data, 'status') as Exclude<RegistrationStatus, 'pending'>,
            textValue(data, 'reason'),
          );
          onSaved();
        }}
      >
        {(errors) => (
          <>
            <SelectField
              label="Decision"
              name="status"
              defaultValue={
                registration.status === 'approved' ? 'revoked' : 'approved'
              }
            >
              {registration.status !== 'approved' && (
                <option value="approved">Approve</option>
              )}
              <option value="rejected">Reject</option>
              <option value="revoked">Revoke approval</option>
            </SelectField>
            <TextAreaField
              name="reason"
              label="Reason (required for rejection or revocation)"
              error={errors.reason}
            />
          </>
        )}
      </ActionForm>
    </Card>
  );
}
