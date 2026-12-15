import type { ManagedAuction } from '../../types/access';
import { saveAuction } from '../../services/accessService';
import {
  auctionErrors,
  auctionInput,
  localTimeZone,
} from '../../utils/auctionForm';
import { localDateTime } from '../../utils/lotForm';
import { TextField } from '../molecules/TextField';
import { TextAreaField } from '../molecules/TextAreaField';
import { ActionForm } from './ActionForm';
export function AuctionEditor({
  auction,
  onSaved,
}: {
  auction?: ManagedAuction;
  onSaved: (saved: ManagedAuction) => void;
}) {
  const timeZone = `Time zone: ${localTimeZone()}`;
  return (
    <ActionForm
      label={auction ? 'Edit auction' : 'Create auction'}
      submitLabel={auction ? 'Save changes' : 'Create draft auction'}
      successMessage="Auction saved"
      validate={auctionErrors}
      action={async (data) =>
        onSaved(await saveAuction(auction?.id, auctionInput(data)))
      }
    >
      {(errors) => (
        <>
          <TextField
            name="title"
            label="Title"
            defaultValue={auction?.title}
            error={errors.title}
            required
          />
          <TextAreaField
            name="description"
            label="Description"
            defaultValue={auction?.description}
            error={errors.description}
            required
          />
          <TextField
            name="startsAt"
            label="Starts at (your local time)"
            hint={timeZone}
            type="datetime-local"
            defaultValue={localDateTime(auction?.startsAt)}
            error={errors.startsAt}
            required
          />
          <TextField
            name="endsAt"
            label="Ends at (your local time)"
            hint={timeZone}
            type="datetime-local"
            defaultValue={localDateTime(auction?.endsAt)}
            error={errors.endsAt}
            required
          />
        </>
      )}
    </ActionForm>
  );
}
