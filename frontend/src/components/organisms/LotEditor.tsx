import type { CatalogueLot, ManagedAuction } from '../../types/access';
import { saveLot } from '../../services/accessService';
import { localDateTime, lotErrors, lotInput } from '../../utils/lotForm';
import { TextField } from '../molecules/TextField';
import { TextAreaField } from '../molecules/TextAreaField';
import { SelectField } from '../molecules/SelectField';
import { ActionForm } from './ActionForm';
export function LotEditor({
  lot,
  auctions,
  onSaved,
}: {
  lot?: CatalogueLot;
  auctions: ManagedAuction[];
  onSaved: () => void;
}) {
  return (
    <ActionForm
      label={lot ? 'Edit lot' : 'Create lot'}
      submitLabel="Save lot"
      successMessage="Lot saved"
      validate={lotErrors}
      action={async (data) => {
        await saveLot(lot?.id, lotInput(data));
        onSaved();
      }}
    >
      {(errors) => (
        <>
          <SelectField
            name="auctionId"
            label="Auction"
            error={errors.auctionId}
            defaultValue={lot?.auctionId ?? ''}
            required
          >
            <option value="">Select an auction</option>
            {auctions.map((auction) => (
              <option key={auction.id} value={auction.id}>
                {auction.title}
              </option>
            ))}
          </SelectField>
          <TextField
            name="lotNumber"
            label="Lot number"
            type="number"
            min="1"
            step="1"
            defaultValue={lot?.lotNumber}
            error={errors.lotNumber}
            required
          />
          <TextField
            name="title"
            label="Title"
            defaultValue={lot?.title}
            error={errors.title}
            required
          />
          <TextAreaField
            name="description"
            label="Description"
            defaultValue={lot?.description}
            error={errors.description}
            required
          />
          <TextField
            name="startingPrice"
            label="Starting price (€)"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={lot?.startingPrice}
            error={errors.startingPrice}
            required
          />
          <TextField
            name="closesAt"
            label="Closes at (your local time)"
            type="datetime-local"
            defaultValue={localDateTime(lot?.closesAt)}
            error={errors.closesAt}
            required
          />
          <SelectField
            name="status"
            label="Preparation status"
            defaultValue={lot?.status ?? 'draft'}
          >
            <option value="draft">Draft</option>
            <option value="ready">Ready for publication</option>
          </SelectField>
        </>
      )}
    </ActionForm>
  );
}
