import { submitBid } from '../../services/accessService';
import { amountError } from '../../utils/bidding';
import { textValue } from '../../utils/form';
import { TextField } from '../molecules/TextField';
import { ActionForm } from './ActionForm';
export function BidForm({
  lotId,
  minimum,
}: {
  lotId: string;
  minimum: number;
}) {
  return (
    <ActionForm
      label="Place bid"
      submitLabel="Place bid"
      successMessage="Bid accepted"
      validate={(data) => ({
        amount: amountError(textValue(data, 'amount'), minimum),
      })}
      action={async (data) => {
        await submitBid(lotId, Number(data.get('amount')));
      }}
    >
      {(errors) => (
        <TextField
          name="amount"
          type="number"
          min={minimum}
          step="0.01"
          label="Your bid (€)"
          error={errors.amount}
          required
        />
      )}
    </ActionForm>
  );
}
