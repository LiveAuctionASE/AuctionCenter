import type { Dispute } from '../../types/access';
import { openDispute } from '../../services/accessService';
import { requiredValue, textValue } from '../../utils/form';
import { TextAreaField } from '../molecules/TextAreaField';
import { Section } from '../molecules/Section';
import { ActionForm } from './ActionForm';
export function BidderDisputes({
  auctionId,
  disputes,
  onSaved,
}: {
  auctionId: string;
  disputes: Dispute[];
  onSaved: () => void;
}) {
  return (
    <Section title="Disputes">
      <ActionForm
        label="Raise dispute"
        submitLabel="Submit dispute"
        resetOnSuccess
        validate={(data) => ({ message: requiredValue(data, 'message') })}
        action={async (data) => {
          await openDispute(auctionId, textValue(data, 'message'));
          onSaved();
        }}
      >
        {(errors) => (
          <TextAreaField
            name="message"
            label="Describe the dispute"
            error={errors.message}
            required
          />
        )}
      </ActionForm>
      {disputes.map((dispute) => (
        <article key={dispute.id}>
          <p>{dispute.message}</p>
          <p>Status: {dispute.status}</p>
          {dispute.resolution && <p>Resolution: {dispute.resolution}</p>}
        </article>
      ))}
    </Section>
  );
}
