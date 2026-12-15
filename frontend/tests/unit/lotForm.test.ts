import { expect, it } from 'vitest';
import { lotErrors, lotInput } from '../../src/utils/lotForm';
import { localDateTime } from '../../src/utils/localTime';
import type { CatalogueLot, ManagedAuction } from '../../src/types/access';
const auction = {
  id: 'a1',
  startsAt: '2027-01-15T10:00:00Z',
  endsAt: '2027-01-15T20:00:00Z',
} as ManagedAuction;
const otherLot = { id: 'l2', auctionId: 'a1', lotNumber: 2 } as CatalogueLot;
// 18:00 UTC is inside the auction in every time zone.
const closing = '2027-01-15T18:00:00.000Z';
function validForm(values: Record<string, string> = {}) {
  const form = new FormData();
  Object.entries({
    auctionId: ' a1 ',
    lotNumber: '1',
    title: ' Watch ',
    description: ' Description ',
    conditionReport: ' Small scratch ',
    startingPrice: '100.50',
    estimateLow: '150',
    estimateHigh: '250',
    reservePrice: '',
    closesAt: localDateTime(closing),
    status: 'ready',
    ...values,
  }).forEach(([key, value]) => form.set(key, value));
  return form;
}
const noErrors = (errors: Record<string, string | undefined>) =>
  Object.values(errors).every((error) => !error);
it('converts prepared lot values and local closing time into the API format', () => {
  const form = validForm();
  const context = { photoIds: ['p2', 'p1'], mainPhotoId: 'p1' };
  expect(noErrors(lotErrors(form, context))).toBe(true);
  expect(lotInput(form, context)).toEqual({
    auctionId: 'a1',
    lotNumber: 1,
    title: 'Watch',
    description: 'Description',
    conditionReport: 'Small scratch',
    startingPrice: 100.5,
    estimateLow: 150,
    estimateHigh: 250,
    reservePrice: null,
    closesAt: closing,
    status: 'ready',
    photoIds: ['p2', 'p1'],
    mainPhotoId: 'p1',
  });
  expect(lotInput(validForm({ reservePrice: '120' })).reservePrice).toBe(120);
});
it('rejects missing fields, invalid numbers and dates before serialization', () => {
  const form = new FormData();
  const errors = lotErrors(form);
  expect(errors.reservePrice).toBeUndefined();
  expect(errors.photos).toBeUndefined();
  const { reservePrice, photos, ...required } = errors;
  expect([reservePrice, photos]).toEqual([undefined, undefined]);
  expect(Object.values(required).every(Boolean)).toBe(true);
  expect(
    lotErrors(
      validForm({
        lotNumber: '1.5',
        startingPrice: 'Infinity',
        estimateLow: '1.234',
        reservePrice: '-1',
        closesAt: 'invalid',
      }),
    ),
  ).toMatchObject({
    lotNumber: expect.any(String),
    startingPrice: expect.any(String),
    estimateLow: expect.any(String),
    reservePrice: expect.any(String),
    closesAt: expect.any(String),
  });
  expect(lotInput(validForm({ status: 'draft' })).status).toBe('draft');
});
it('checks estimates, the reserve, lot numbers and the auction schedule', () => {
  const context = { auctions: [auction], lots: [otherLot], photoIds: ['p1'] };
  expect(
    lotErrors(
      validForm({
        lotNumber: '2',
        estimateLow: '300',
        reservePrice: '50',
        closesAt: '2027-01-17T10:00',
      }),
      context,
    ),
  ).toMatchObject({
    lotNumber: 'Lot 2 is already used in this auction.',
    estimateLow: 'The lower estimate cannot be higher than the upper estimate.',
    reservePrice: 'The reserve cannot be lower than the starting price.',
    closesAt: expect.stringMatching(/^Choose a closing time between /),
  });
  // Editing lot l2 itself may keep its number; equal estimates are fine.
  expect(
    noErrors(
      lotErrors(validForm({ lotNumber: '2', estimateLow: '250' }), {
        ...context,
        lotId: 'l2',
      }),
    ),
  ).toBe(true);
  expect(
    lotErrors(validForm({ startingPrice: 'x', reservePrice: '50' }), context)
      .reservePrice,
  ).toBeUndefined();
});
it('needs a photo to mark a lot ready and waits for running uploads', () => {
  expect(lotErrors(validForm()).photos).toBe(
    'Add at least one photo before marking the lot ready.',
  );
  expect(lotErrors(validForm({ status: 'draft' })).photos).toBeUndefined();
  expect(
    lotErrors(validForm(), { photoIds: ['p1'], uploading: true }).photos,
  ).toBe('Wait until the photos have finished uploading.');
});
it('keeps an unchanged saved closing time and refuses clock-change times', () => {
  const savedClosesAt = '2027-01-15T18:00:30Z';
  const form = validForm({ closesAt: localDateTime(savedClosesAt) });
  expect(lotInput(form, { savedClosesAt }).closesAt).toBe(savedClosesAt);
  expect(lotInput(form).closesAt).toBe(
    new Date(localDateTime(savedClosesAt)).toISOString(),
  );
  const invalid = validForm({ closesAt: 'invalid' });
  expect(lotErrors(invalid).closesAt).toBe('Enter a valid closing time.');
  expect(() => lotInput(invalid)).toThrow();
});
