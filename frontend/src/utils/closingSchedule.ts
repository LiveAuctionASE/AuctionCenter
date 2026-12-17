import type {
  ClosingSchedule,
  ManagedAuction,
  ManagedLot,
} from '../types/access';
import { formatDateTime } from './format';
import { localDateTime, resolveLocalTime } from './localTime';

const minute = 60_000;
type Auction = Pick<ManagedAuction, 'startsAt' | 'endsAt' | 'closingSchedule'>;
// What the manager typed: a datetime-local value and a number of minutes.
export type ScheduleFields = { firstClosesAt: string; intervalMinutes: string };
export type ScheduleErrors = {
  firstClosesAt?: string;
  intervalMinutes?: string;
};
export type ScheduledLot = {
  lot: ManagedLot;
  // Calculated closing time in milliseconds; outside says why it is not allowed.
  time: number;
  outside?: 'before' | 'after';
};

// Lots close in lot-number order: the lowest number closes first.
export function scheduleOrder(lots: ManagedLot[]) {
  return [...lots].sort((a, b) => a.lotNumber - b.lotNumber);
}

export function scheduleFields(auction: Auction): ScheduleFields {
  const saved = auction.closingSchedule;
  return {
    firstClosesAt: localDateTime(saved?.firstClosesAt),
    intervalMinutes: saved ? String(saved.intervalMinutes) : '',
  };
}

function readInterval(value: string) {
  const minutes = /^\d+$/.test(value.trim()) ? Number(value) : NaN;
  return Number.isSafeInteger(minutes) && minutes >= 1 ? minutes : undefined;
}

function readFirst(fields: ScheduleFields, auction: Auction) {
  return resolveLocalTime(
    fields.firstClosesAt,
    'Enter a valid closing time for the first lot.',
    auction.closingSchedule?.firstClosesAt,
  );
}

// The closing time of each lot, in order, or undefined while a field is invalid.
export function previewSchedule(
  fields: ScheduleFields,
  auction: Auction,
  lots: ManagedLot[],
): ScheduledLot[] | undefined {
  const first = readFirst(fields, auction);
  const interval = readInterval(fields.intervalMinutes);
  if ('error' in first || interval === undefined) return undefined;
  const start = Date.parse(auction.startsAt);
  const end = Date.parse(auction.endsAt);
  return scheduleOrder(lots).map((lot, index) => {
    const time = first.time + index * interval * minute;
    if (time < start) return { lot, time, outside: 'before' };
    return time > end ? { lot, time, outside: 'after' } : { lot, time };
  });
}

export function scheduleErrors(
  fields: ScheduleFields,
  auction: Auction,
  lots: ManagedLot[],
): ScheduleErrors {
  const first = readFirst(fields, auction);
  const interval = readInterval(fields.intervalMinutes);
  const errors: ScheduleErrors = {
    firstClosesAt: 'error' in first ? first.error : undefined,
    intervalMinutes:
      interval === undefined
        ? 'Enter a whole number of minutes, 1 or more.'
        : undefined,
  };
  if ('error' in first) return errors;
  const [start, end] = [auction.startsAt, auction.endsAt].map(Date.parse);
  const shown = [auction.startsAt, auction.endsAt].map(formatDateTime);
  if (first.time < start || first.time > end)
    errors.firstClosesAt = `The first lot must close between ${shown[0]} and ${shown[1]}.`;
  else if (
    interval !== undefined &&
    first.time + (lots.length - 1) * interval * minute > end
  )
    errors.intervalMinutes = `With ${lots.length} lots, the last lot would close after the auction ends (${shown[1]}). Choose an earlier first closing time or a shorter interval.`;
  return errors;
}

// Call only after scheduleErrors found no problems.
export function scheduleInput(
  fields: ScheduleFields,
  auction: Auction,
): ClosingSchedule {
  const first = readFirst(fields, auction);
  const interval = readInterval(fields.intervalMinutes);
  if ('error' in first || interval === undefined)
    throw new Error('The closing schedule must be valid before saving.');
  return { firstClosesAt: first.iso, intervalMinutes: interval };
}

// A time to show in the preview. Times far outside the auction are not shown.
export function formatScheduled(time: number) {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? '' : formatDateTime(date.toISOString());
}
