import { expect, it } from 'vitest';
import {
  auctionErrors,
  auctionInput,
  auctionManagementPath,
  localTimeZone,
} from '../../src/utils/auctionForm';
function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
}
const valid = {
  title: ' Spring art sale ',
  description: ' Paintings and prints. ',
  startsAt: '2027-03-01T10:00',
  endsAt: '2027-03-01T18:30',
};
it('converts local start and end times into UTC for the API', () => {
  const data = form(valid);
  expect(Object.values(auctionErrors(data)).every((error) => !error)).toBe(
    true,
  );
  expect(auctionInput(data)).toEqual({
    title: 'Spring art sale',
    description: 'Paintings and prints.',
    startsAt: new Date('2027-03-01T10:00').toISOString(),
    endsAt: new Date('2027-03-01T18:30').toISOString(),
  });
});
it('requires every field', () => {
  expect(auctionErrors(form({}))).toEqual({
    title: 'Enter a title.',
    description: 'Enter a description.',
    startsAt: 'Enter a valid start time.',
    endsAt: 'Enter a valid end time.',
  });
});
it('requires the end time to be after the start time', () => {
  for (const endsAt of ['2027-03-01T09:00', valid.startsAt])
    expect(auctionErrors(form({ ...valid, endsAt })).endsAt).toBe(
      'The end time must be after the start time.',
    );
  expect(
    auctionErrors(form({ ...valid, startsAt: 'invalid' })).endsAt,
  ).toBeUndefined();
});
it('keeps unchanged saved times exactly, even with seconds or a repeated hour', () => {
  process.env.TZ = 'Europe/Vienna';
  // 01:30 UTC on 31 October 2027 is the second 02:30 in Vienna.
  const saved = {
    startsAt: '2027-10-31T01:30:30Z',
    endsAt: '2027-10-31T20:00:00Z',
  };
  const data = form({
    ...valid,
    startsAt: '2027-10-31T02:30',
    endsAt: '2027-10-31T21:00',
  });
  expect(auctionErrors(data, saved)).toMatchObject({
    startsAt: undefined,
    endsAt: undefined,
  });
  expect(auctionInput(data, saved)).toMatchObject(saved);
  // The same wall time typed for a new auction is refused instead of guessed.
  expect(auctionErrors(data).startsAt).toBe(
    'This time happens twice on this day because the clocks go back. Choose another time.',
  );
  expect(
    auctionErrors(form({ ...valid, startsAt: '2027-03-28T02:30' })).startsAt,
  ).toBe(
    'This time does not exist on this day because the clocks go forward. Choose another time.',
  );
  expect(() => auctionInput(data)).toThrow();
});
it('names the time zone and builds safe management links', () => {
  expect(localTimeZone()).toBe(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  expect(auctionManagementPath('a/1')).toBe('/management/auctions/a%2F1');
});
