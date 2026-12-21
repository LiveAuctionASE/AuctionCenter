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
import { FieldGroup } from '../molecules/FieldGroup';
import { Section } from '../molecules/Section';
import { LotStatusBadge } from '../molecules/LotStatusBadge';
import { Icon } from '../atoms/Icon';
import { Button } from '../atoms/Button';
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
      placeholder="0.00"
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
  onCancel,
}: {
  lot?: CatalogueLot;
  auctions: ManagedAuction[];
  lots?: CatalogueLot[];
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const { draft, keepIfSessionEnded, clear } = useFormDraft(
    `lot:${lot?.id ?? 'new'}`,
  );
  const [start] = useState(() => ({
    values: startValues(lot, draft),
    photos: startPhotos(lot, draft),
  }));
  const values = start.values;
  const [status, setStatus] = useState<'draft' | 'ready'>(
    values.status === 'ready' ? 'ready' : 'draft',
  );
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
    <Section
      variant="panel"
      className="lot-editor-panel"
      title={lot ? 'Edit lot' : 'Create lot'}
      description={
        lot
          ? `Editing lot ${lot.lotNumber}: ${lot.title}. Save your changes or cancel to create a new lot.`
          : undefined
      }
      action={<LotStatusBadge status={status} />}
    >
      <ActionForm
        label={lot ? 'Edit lot' : 'Create lot'}
        className="lot-editor"
        submitLabel={
          <>
            <Icon name="save" />
            Save lot
          </>
        }
        actionHint={
          <>
            <Icon name="lock" />
            Not visible to bidders until published
          </>
        }
        stickyActions
        secondaryAction={
          onCancel ? (
            <Button variant="secondary" onClick={onCancel}>
              {lot ? 'Cancel editing' : 'Cancel'}
            </Button>
          ) : undefined
        }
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
            <FieldGroup
              title="Lot details"
              icon="file"
              step="01"
              description="Start with the story behind your lot."
            >
              <div className="field-grid">
                <SelectField
                  name="auctionId"
                  label="Auction"
                  error={errors.auctionId}
                  defaultValue={values.auctionId}
                  required
                >
                  <option value="">Select a draft auction</option>
                  {auctions.map((auction) => (
                    <option key={auction.id} value={auction.id}>
                      {auction.title}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  name="lotNumber"
                  label="Lot number"
                  placeholder="e.g. 001"
                  hint="A unique number within this auction."
                  hintPosition="after"
                  type="number"
                  min="1"
                  step="1"
                  defaultValue={values.lotNumber}
                  error={errors.lotNumber}
                  required
                />
              </div>
              <TextField
                name="title"
                label="Title"
                placeholder="e.g. Italian scooter, 1966"
                defaultValue={values.title}
                error={errors.title}
                required
              />
              <div className="field-grid">
                <TextAreaField
                  name="description"
                  label="Description"
                  placeholder="Tell bidders what makes this lot special…"
                  defaultValue={values.description}
                  error={errors.description}
                  required
                />
                <TextAreaField
                  name="conditionReport"
                  label="Condition report"
                  placeholder="Note the condition, wear, or any restoration…"
                  defaultValue={values.conditionReport}
                  error={errors.conditionReport}
                  required
                />
              </div>
            </FieldGroup>
            <FieldGroup
              title="Valuation"
              icon="euro"
              step="02"
              description="Set a starting point and guide bidder expectations."
            >
              <div className="field-grid">
                <MoneyField
                  name="startingPrice"
                  label="Starting price (€)"
                  value={values.startingPrice}
                  error={errors.startingPrice}
                />
                <MoneyField
                  name="reservePrice"
                  label="Reserve price (€, optional)"
                  value={values.reservePrice}
                  error={errors.reservePrice}
                  required={false}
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
              </div>
              <p className="private-note">
                <Icon name="lock" />
                Hidden from bidders. The lot is not sold below this price.
              </p>
            </FieldGroup>
            <PhotoManager state={photos} error={errors.photos} />
            <FieldGroup
              title="Schedule and preparation"
              icon="calendar"
              step="04"
              description="Choose when your lot closes and how ready it is."
            >
              <div className="field-grid">
                <TextField
                  name="closesAt"
                  label="Closes at (your local time)"
                  hint={`Time zone: ${localTimeZone()}. Must be within the auction's schedule.`}
                  hintPosition="after"
                  type="datetime-local"
                  defaultValue={values.closesAt}
                  error={errors.closesAt}
                  required
                />
                <SelectField
                  name="status"
                  label="Preparation status"
                  value={status}
                  onChange={(event) =>
                    setStatus(
                      event.target.value === 'ready' ? 'ready' : 'draft',
                    )
                  }
                  hint="Ready lots can be included when the auction is published."
                >
                  <option value="draft">Draft</option>
                  <option value="ready">Ready for publication</option>
                </SelectField>
              </div>
            </FieldGroup>
          </>
        )}
      </ActionForm>
    </Section>
  );
}
