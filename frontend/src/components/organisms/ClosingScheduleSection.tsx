import { useState, type ChangeEvent } from 'react';
import type { ManagedAuction, ManagedLot } from '../../types/access';
import { saveClosingSchedule } from '../../services/accessService';
import { useFormDraft } from '../../hooks/useFormDraft';
import { localTimeZone } from '../../utils/auctionForm';
import {
  formatScheduled,
  previewSchedule,
  scheduleErrors,
  scheduleFields,
  scheduleInput,
  scheduleOrder,
  type ScheduledLot,
  type ScheduleFields,
} from '../../utils/closingSchedule';
import { formatDateTime } from '../../utils/format';
import { KeptEntriesNotice } from '../molecules/KeptEntriesNotice';
import { Section } from '../molecules/Section';
import { TextField } from '../molecules/TextField';
import { ActionForm } from './ActionForm';

type Props = {
  auction: ManagedAuction;
  lots: ManagedLot[];
  onSaved: () => Promise<unknown>;
};
// Staggered closing: managers choose when the first lot closes and how many
// minutes apart the next ones close. Published auctions show the saved times.
export function ClosingScheduleSection({ auction, lots, onSaved }: Props) {
  return (
    <Section title="Closing schedule">
      <p>
        Lots close one after another in lot-number order: the lowest lot number
        closes first.
      </p>
      {auction.status === 'draft' ? (
        <ScheduleForm auction={auction} lots={lots} onSaved={onSaved} />
      ) : (
        <SavedSchedule auction={auction} lots={lots} />
      )}
    </Section>
  );
}

function ScheduleForm({ auction, lots, onSaved }: Props) {
  const { draft, keepIfSessionEnded, clear } = useFormDraft(
    `schedule:${auction.id}`,
  );
  const [fields, setFields] = useState<ScheduleFields>(() => ({
    ...scheduleFields(auction),
    ...draft,
  }));
  const change =
    (name: keyof ScheduleFields) => (event: ChangeEvent<HTMLInputElement>) =>
      setFields((current) => ({ ...current, [name]: event.target.value }));
  return (
    <ActionForm
      label="Closing schedule"
      submitLabel="Save closing schedule"
      successMessage="Closing schedule saved. The lot closing times changed."
      validate={() => scheduleErrors(fields, auction, lots)}
      action={async (data) => {
        try {
          await saveClosingSchedule(auction.id, scheduleInput(fields, auction));
          clear();
          await onSaved();
        } catch (error) {
          keepIfSessionEnded(error, data);
          throw error;
        }
      }}
    >
      {(errors) => (
        <>
          {draft && <KeptEntriesNotice />}
          <TextField
            name="firstClosesAt"
            label="First lot closes at (your local time)"
            hint={`Time zone: ${localTimeZone()}`}
            type="datetime-local"
            value={fields.firstClosesAt}
            onChange={change('firstClosesAt')}
            error={errors.firstClosesAt}
            required
          />
          <TextField
            name="intervalMinutes"
            label="Minutes between lots"
            hint="Each next lot closes this many minutes after the one before."
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={fields.intervalMinutes}
            onChange={change('intervalMinutes')}
            error={errors.intervalMinutes}
            required
          />
          <h3>Preview</h3>
          <SchedulePreview
            lots={lots}
            preview={previewSchedule(fields, auction, lots)}
          />
        </>
      )}
    </ActionForm>
  );
}

function SchedulePreview({
  lots,
  preview,
}: {
  lots: ManagedLot[];
  preview?: ScheduledLot[];
}) {
  if (lots.length === 0)
    return (
      <p>
        This auction has no lots yet. After lots are added, save the schedule
        again to set their closing times.
      </p>
    );
  if (!preview)
    return (
      <p>
        Enter the first closing time and the minutes between lots to see when
        each lot closes. Nothing changes until you save.
      </p>
    );
  return <ScheduleList rows={preview} label="Closing order preview" />;
}

function SavedSchedule({ auction, lots }: Omit<Props, 'onSaved'>) {
  const saved = auction.closingSchedule;
  return (
    <>
      {saved && (
        <p>
          The first lot closes at {formatDateTime(saved.firstClosesAt)}; each
          next lot closes {saved.intervalMinutes} minutes later.
        </p>
      )}
      {lots.length === 0 ? (
        <p>This auction has no lots.</p>
      ) : (
        <ScheduleList
          rows={scheduleOrder(lots).map((lot) => ({ lot }))}
          label="Closing order"
        />
      )}
    </>
  );
}

const outsideText = {
  before: 'before the auction starts',
  after: 'after the auction ends',
};
type Row = { lot: ManagedLot } & Partial<Omit<ScheduledLot, 'lot'>>;
// The list order is the closing order. A preview shows the calculated time
// and the current one; otherwise only the current closing time is shown.
function ScheduleList({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <ol className="schedule-list" aria-label={label}>
      {rows.map(({ lot, time, outside }) => (
        <li key={lot.id}>
          <span className="schedule-lot">
            Lot {lot.lotNumber}: {lot.title}
          </span>
          {time === undefined ? (
            <span>Closes {formatDateTime(lot.closesAt)}</span>
          ) : (
            <>
              <span className={outside && 'schedule-outside'}>
                Will close {formatScheduled(time)}
                {outside && ` (${outsideText[outside]})`}
              </span>
              <span className="field-hint">
                Now closes {formatDateTime(lot.closesAt)}
              </span>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
