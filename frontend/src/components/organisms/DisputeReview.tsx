import type { Dispute } from '../../types/access';
import { resolveDispute } from '../../services/accessService';
import { requiredValue, textValue } from '../../utils/form';
import { Card } from '../molecules/Card';
import { SelectField } from '../molecules/SelectField';
import { TextAreaField } from '../molecules/TextAreaField';
import { ActionForm } from './ActionForm';
export function DisputeReview({
  auctionId,
  dispute,
  onSaved,
}: {
  auctionId: string;
  dispute: Dispute;
  onSaved: () => void;
}) {
  return (
    <Card title={`Dispute from ${dispute.bidderName}`}>
      <p>{dispute.message}</p>
      <p>Status: {dispute.status}</p>
      {dispute.resolution && <p>Resolution: {dispute.resolution}</p>}
      {dispute.status === 'open' && (
        <ActionForm
          label={`Resolve dispute ${dispute.id}`}
          submitLabel="Save resolution"
          validate={(data) => ({
            resolution: requiredValue(data, 'resolution'),
          })}
          action={async (data) => {
            await resolveDispute(
              auctionId,
              dispute.id,
              textValue(data, 'status') === 'dismissed'
                ? 'dismissed'
                : 'resolved',
              textValue(data, 'resolution'),
            );
            onSaved();
          }}
        >
          {(errors) => (
            <>
              <SelectField name="status" label="Outcome">
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </SelectField>
              <TextAreaField
                name="resolution"
                label="Resolution"
                error={errors.resolution}
                required
              />
            </>
          )}
        </ActionForm>
      )}
    </Card>
  );
}
