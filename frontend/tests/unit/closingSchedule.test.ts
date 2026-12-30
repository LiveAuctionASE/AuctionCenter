import { beforeAll, expect, it } from 'vitest';
import {
  formatScheduled,
  previewSchedule,
  scheduleErrors,
  scheduleFields,
  scheduleInput,
  scheduleOrder,
} from '../../src/utils/closingSchedule';
import { formatDateTime } from '../../src/utils/format';
import { localDateTime } from '../../src/utils/localTime';
import type { ManagedLot } from '../../src/types/access';

const auction = {
  startsAt: '2027-01-15T10:00:00Z',
  endsAt: '2027-01-15T20:00:00Z',
  closingSchedule: null,
};
const lot = (lotNumber: number): ManagedLot => ({
  id: `l${lotNumber}`,
  lotNumber,
  title: `Lot title ${lotNumber}`,
  status: 'ready',
  closesAt: '2027-01-15T19:00:00Z',
});
const lots = [lot(3), lot(1), lot(2)];
// Field values are local times; build them from UTC so any test zone works.
const local = (iso: string) => localDateTime(iso);
const fields = (first: string, interval = '10') => ({
  firstClosesAt: local(first),
  intervalMinutes: interval,
});
let shown: { start: string; end: string };
beforeAll(() => {
  shown = {
    start: formatDateTime(auction.startsAt),
    end: formatDateTime(auction.endsAt),
  };
});

it('orders lots by lot number, lowest first, without changing the list', () => {
  expect(scheduleOrder(lots).map((item) => item.lotNumber)).toEqual([1, 2, 3]);
  expect(lots.map((item) => item.lotNumber)).toEqual([3, 1, 2]);
});

it('previews each closing time from the first time and the interval', () => {
  const preview = previewSchedule(
    fields('2027-01-15T17:00:00Z', '15'),
    auction,
    lots,
  );
  expect(
    preview?.map(({ lot, time, outside }) => [
      lot.id,
      new Date(time).toISOString(),
      outside,
    ]),
  ).toEqual([
    ['l1', '2027-01-15T17:00:00.000Z', undefined],
    ['l2', '2027-01-15T17:15:00.000Z', undefined],
    ['l3', '2027-01-15T17:30:00.000Z', undefined],
  ]);
});

it('marks lots that would close outside the auction, and has no preview while a field is invalid', () => {
  const late = previewSchedule(fields('2027-01-15T19:55:00Z'), auction, lots);
  expect(late?.map((item) => item.outside)).toEqual([
    undefined,
    'after',
    'after',
  ]);
  const early = previewSchedule(fields('2027-01-15T09:00:00Z'), auction, lots);
  expect(early?.[0].outside).toBe('before');
  expect(
    previewSchedule(fields('2027-01-15T17:00:00Z', ''), auction, lots),
  ).toBeUndefined();
  expect(
    previewSchedule({ firstClosesAt: '', intervalMinutes: '5' }, auction, lots),
  ).toBeUndefined();
});

it('accepts a schedule that fits the auction and sends UTC times', () => {
  const values = fields('2027-01-15T17:00:00Z');
  expect(scheduleErrors(values, auction, lots)).toEqual({
    firstClosesAt: undefined,
    intervalMinutes: undefined,
  });
  expect(scheduleInput(values, auction)).toEqual({
    firstClosesAt: '2027-01-15T17:00:00.000Z',
    intervalMinutes: 10,
  });
  // The last lot may close exactly when the auction ends.
  const last = fields('2027-01-15T19:40:00Z');
  expect(scheduleErrors(last, auction, lots).intervalMinutes).toBeUndefined();
});

it('requires a valid first time and a whole number of minutes', () => {
  for (const interval of ['', '0', '-5', '1.5', 'ten'])
    expect(
      scheduleErrors(fields('2027-01-15T17:00:00Z', interval), auction, lots),
    ).toEqual({
      firstClosesAt: undefined,
      intervalMinutes: 'Enter a whole number of minutes, 1 or more.',
    });
  expect(
    scheduleErrors({ firstClosesAt: '', intervalMinutes: '10' }, auction, lots),
  ).toEqual({
    firstClosesAt: 'Enter a valid closing time for the first lot.',
    intervalMinutes: undefined,
  });
  expect(() =>
    scheduleInput({ firstClosesAt: '', intervalMinutes: '10' }, auction),
  ).toThrow();
});

it('rejects closing times outside the auction schedule', () => {
  const between = () =>
    `The first lot must close between ${shown.start} and ${shown.end}.`;
  expect(
    scheduleErrors(fields('2027-01-15T09:59:00Z'), auction, lots).firstClosesAt,
  ).toBe(between());
  expect(
    scheduleErrors(fields('2027-01-15T20:01:00Z'), auction, []).firstClosesAt,
  ).toBe(between());
  expect(
    scheduleErrors(fields('2027-01-15T19:50:00Z'), auction, lots)
      .intervalMinutes,
  ).toBe(
    `With 3 lots, the last lot would close after the auction ends (${shown.end}). Choose an earlier first closing time or a shorter interval.`,
  );
});

it('fills in a saved schedule and keeps an unchanged first time exactly', () => {
  const saved = {
    ...auction,
    closingSchedule: {
      firstClosesAt: '2027-01-15T17:00:30Z',
      intervalMinutes: 5,
    },
  };
  const values = scheduleFields(saved);
  expect(values).toEqual({
    firstClosesAt: local('2027-01-15T17:00:30Z'),
    intervalMinutes: '5',
  });
  expect(scheduleInput(values, saved).firstClosesAt).toBe(
    '2027-01-15T17:00:30Z',
  );
  expect(scheduleFields(auction)).toEqual({
    firstClosesAt: '',
    intervalMinutes: '',
  });
});

it('formats preview times, leaving out times too far away to show', () => {
  const time = Date.parse('2027-01-15T17:00:00Z');
  expect(formatScheduled(time)).toBe(formatDateTime('2027-01-15T17:00:00Z'));
  expect(formatScheduled(1e20)).toBe('');
});
