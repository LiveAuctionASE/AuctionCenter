import { useState } from 'react';
import type {
  CatalogueLot,
  LotPhoto,
  ManagedAuction,
} from '../../types/access';
import { saveLot } from '../../services/accessService';
import { useFormDraft } from '../../hooks/useFormDraft';
import { useLotPhotos, type KeptPhotos } from '../../hooks/useLotPhotos';
import { localTimeZone } from '../../utils/auctionForm';
import { localDateTime } from '../../utils/localTime';
import { lotErrors, lotInput } from '../../utils/lotForm';
import { TextField } from '../molecules/TextField';
import { TextAreaField } from '../molecules/TextAreaField';
import { SelectField } from '../molecules/SelectField';
import { Alert } from '../molecules/Alert';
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
  value?: string;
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
      defaultValue={value}
      error={error}
      required={required}
    />
  );
}
type Values = Record<string, string | undefined>;
const amount = (value?: number | null) => value?.toString() ?? '';
// What the form starts with: entries kept after a lost session, else the lot.
function startValues(lot?: CatalogueLot, draft?: Values): Values {
  if (draft) return draft;
  if (!lot) return { auctionId: '', status: 'draft' };
  return {
    auctionId: lot.auctionId,
    lotNumber: String(lot.lotNumber),
    title: lot.title,
    description: lot.description,
    conditionReport: lot.conditionReport,
    startingPrice: amount(lot.startingPrice),
    estimateLow: amount(lot.estimateLow),
    estimateHigh: amount(lot.estimateHigh),
    reservePrice: amount(lot.reservePrice),
    closesAt: localDateTime(lot.closesAt),
    status: lot.status,
  };
}
// Photos are not form fields, so a kept draft stores them as JSON.
const photoDraft = ({ photos, mainPhotoId }: KeptPhotos) => ({
  photoList: JSON.stringify(photos),
  mainPhotoId: mainPhotoId ?? '',
});
function startPhotos(lot?: CatalogueLot, draft?: Values) {
  try {
    const kept: unknown = JSON.parse(draft?.photoList ?? 'null');
    if (Array.isArray(kept))
      return { photos: kept as LotPhoto[], main: draft?.mainPhotoId || null };
  } catch {
    // A damaged draft falls back to the saved photos.
  }
  return { photos: lot?.photos ?? [], main: lot?.mainPhotoId ?? null };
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
  const { draft, keepIfSessionEnded, clear } = useFormDraft(
    `lot:${lot?.id ?? 'new'}`,
  );
  const [start] = useState(() => ({
    values: startValues(lot, draft),
    photos: startPhotos(lot, draft),
  }));
  const values = start.values;
  // A session can also end during a photo upload; keep the entries then too.
  const photos = useLotPhotos(
    start.photos.photos,
    start.photos.main,
    (error, kept, form) =>
      keepIfSessionEnded(
        error,
        new FormData(form ?? undefined),
        photoDraft(kept),
      ),
  );
  const context = {
    lotId: lot?.id,
    auctions,
    lots,
    photoIds: photos.photos.map((photo) => photo.id),
    mainPhotoId: photos.mainPhotoId,
    uploading: photos.uploading > 0,
    savedClosesAt: lot?.closesAt,
  };
  return (
    <ActionForm
      label={lot ? 'Edit lot' : 'Create lot'}
      submitLabel="Save lot"
      successMessage="Lot saved"
      validate={(data) => lotErrors(data, context)}
      action={async (data) => {
        try {
          await saveLot(lot?.id, lotInput(data, context));
          clear();
          onSaved();
        } catch (error) {
          keepIfSessionEnded(error, data, photoDraft(photos));
          throw error;
        }
      }}
    >
      {(errors) => (
        <>
          {draft && (
            <Alert tone="success" title="Your entries were kept">
              <p>
                Your session ended before they were saved. Check them and save
                again.
              </p>
            </Alert>
          )}
          <SelectField
            name="auctionId"
            label="Auction"
            error={errors.auctionId}
            defaultValue={values.auctionId}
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
            defaultValue={values.lotNumber}
            error={errors.lotNumber}
            required
          />
          <TextField
            name="title"
            label="Title"
            defaultValue={values.title}
            error={errors.title}
            required
          />
          <TextAreaField
            name="description"
            label="Description"
            defaultValue={values.description}
            error={errors.description}
            required
          />
          <TextAreaField
            name="conditionReport"
            label="Condition report"
            defaultValue={values.conditionReport}
            error={errors.conditionReport}
            required
          />
          <MoneyField
            name="startingPrice"
            label="Starting price (€)"
            value={values.startingPrice}
            error={errors.startingPrice}
          />
          <MoneyField
            name="estimateLow"
            label="Lower estimate (€)"
            value={values.estimateLow}
            error={errors.estimateLow}
          />
          <MoneyField
            name="estimateHigh"
            label="Upper estimate (€)"
            value={values.estimateHigh}
            error={errors.estimateHigh}
          />
          <MoneyField
            name="reservePrice"
            label="Reserve price (€, optional)"
            hint="Hidden from bidders. The lot is not sold below this price."
            value={values.reservePrice}
            error={errors.reservePrice}
            required={false}
          />
          <TextField
            name="closesAt"
            label="Closes at (your local time)"
            hint={`Time zone: ${localTimeZone()}. Must be within the auction's schedule.`}
            type="datetime-local"
            defaultValue={values.closesAt}
            error={errors.closesAt}
            required
          />
          <PhotoManager state={photos} error={errors.photos} />
          <SelectField
            name="status"
            label="Preparation status"
            defaultValue={values.status}
          >
            <option value="draft">Draft</option>
            <option value="ready">Ready for publication</option>
          </SelectField>
        </>
      )}
    </ActionForm>
  );
}
