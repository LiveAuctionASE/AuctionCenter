import type { CatalogueLot, ManagedAuction } from '../../types/access';
import { saveLot } from '../../services/accessService';
import { useLotPhotos } from '../../hooks/useLotPhotos';
import { localTimeZone } from '../../utils/auctionForm';
import { localDateTime, lotErrors, lotInput } from '../../utils/lotForm';
import { TextField } from '../molecules/TextField';
import { TextAreaField } from '../molecules/TextAreaField';
import { SelectField } from '../molecules/SelectField';
import { ActionForm } from './ActionForm';
import { PhotoManager } from './PhotoManager';
function MoneyField({
  name,
  label,
  value,
  error,
  hint,
  required = true,
}: {
  name: string;
  label: string;
  value?: number | null;
  error?: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <TextField
      name={name}
      label={label}
      hint={hint}
      type="number"
      min="0.01"
      step="0.01"
      inputMode="decimal"
      defaultValue={value ?? undefined}
      error={error}
      required={required}
    />
  );
}
export function LotEditor({
  lot,
  auctions,
  lots = [],
  onSaved,
}: {
  lot?: CatalogueLot;
  auctions: ManagedAuction[];
  lots?: CatalogueLot[];
  onSaved: () => void;
}) {
  const photos = useLotPhotos(lot?.photos ?? [], lot?.mainPhotoId ?? null);
  const context = {
    lotId: lot?.id,
    auctions,
    lots,
    photoIds: photos.photos.map((photo) => photo.id),
    mainPhotoId: photos.mainPhotoId,
    uploading: photos.uploading > 0,
  };
  return (
    <ActionForm
      label={lot ? 'Edit lot' : 'Create lot'}
      submitLabel="Save lot"
      successMessage="Lot saved"
      validate={(data) => lotErrors(data, context)}
      action={async (data) => {
        await saveLot(lot?.id, lotInput(data, context));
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
          <TextAreaField
            name="conditionReport"
            label="Condition report"
            defaultValue={lot?.conditionReport}
            error={errors.conditionReport}
            required
          />
          <MoneyField
            name="startingPrice"
            label="Starting price (€)"
            value={lot?.startingPrice}
            error={errors.startingPrice}
          />
          <MoneyField
            name="estimateLow"
            label="Lower estimate (€)"
            value={lot?.estimateLow}
            error={errors.estimateLow}
          />
          <MoneyField
            name="estimateHigh"
            label="Upper estimate (€)"
            value={lot?.estimateHigh}
            error={errors.estimateHigh}
          />
          <MoneyField
            name="reservePrice"
            label="Reserve price (€, optional)"
            hint="Hidden from bidders. The lot is not sold below this price."
            value={lot?.reservePrice}
            error={errors.reservePrice}
            required={false}
          />
          <TextField
            name="closesAt"
            label="Closes at (your local time)"
            hint={`Time zone: ${localTimeZone()}. Must be within the auction's schedule.`}
            type="datetime-local"
            defaultValue={localDateTime(lot?.closesAt)}
            error={errors.closesAt}
            required
          />
          <PhotoManager state={photos} error={errors.photos} />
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
