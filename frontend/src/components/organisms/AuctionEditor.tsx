import type { ManagedAuction } from '../../types/access';
import { saveAuction } from '../../services/accessService';
import { useFormDraft } from '../../hooks/useFormDraft';
import {
  auctionErrors,
  auctionInput,
  localTimeZone,
} from '../../utils/auctionForm';
import { localDateTime } from '../../utils/localTime';
import { TextField } from '../molecules/TextField';
import { TextAreaField } from '../molecules/TextAreaField';
import { Alert } from '../molecules/Alert';
import { ActionForm } from './ActionForm';
export function AuctionEditor({
  auction,
  onSaved,
}: {
  auction?: ManagedAuction;
  onSaved: (saved: ManagedAuction) => void;
}) {
  const timeZone = `Time zone: ${localTimeZone()}`;
  const { draft, keepIfSessionEnded, clear } = useFormDraft(
    `auction:${auction?.id ?? 'new'}`,
  );
  return (
    <ActionForm
      label={auction ? 'Edit auction' : 'Create auction'}
      submitLabel={auction ? 'Save changes' : 'Create draft auction'}
      successMessage="Auction saved"
      validate={(data) => auctionErrors(data, auction)}
      action={async (data) => {
        try {
          const saved = await saveAuction(
            auction?.id,
            auctionInput(data, auction),
          );
          clear();
          onSaved(saved);
        } catch (error) {
          keepIfSessionEnded(error, data);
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
          <TextField
            name="title"
            label="Title"
            defaultValue={draft?.title ?? auction?.title}
            error={errors.title}
            required
          />
          <TextAreaField
            name="description"
            label="Description"
            defaultValue={draft?.description ?? auction?.description}
            error={errors.description}
            required
          />
          <TextField
            name="startsAt"
            label="Starts at (your local time)"
            hint={timeZone}
            type="datetime-local"
            defaultValue={draft?.startsAt ?? localDateTime(auction?.startsAt)}
            error={errors.startsAt}
            required
          />
          <TextField
            name="endsAt"
            label="Ends at (your local time)"
            hint={timeZone}
            type="datetime-local"
            defaultValue={draft?.endsAt ?? localDateTime(auction?.endsAt)}
            error={errors.endsAt}
            required
          />
        </>
      )}
    </ActionForm>
  );
}
