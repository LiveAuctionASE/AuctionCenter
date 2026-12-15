import { expect, it } from 'vitest';
import { lotErrors, lotInput, localDateTime } from '../../src/utils/lotForm';
function validForm() {
  const form = new FormData();
  Object.entries({
    auctionId: ' a1 ',
    lotNumber: '1',
    title: ' Watch ',
    description: ' Description ',
    startingPrice: '100.50',
    closesAt: '2027-01-15T19:00',
    status: 'ready',
  }).forEach(([key, value]) => form.set(key, value));
  return form;
}
it('converts prepared lot values and local closing time into the API format', () => {
  const form = validForm();
  expect(Object.values(lotErrors(form)).every((error) => !error)).toBe(true);
  expect(lotInput(form)).toEqual({
    auctionId: 'a1',
    lotNumber: 1,
    title: 'Watch',
    description: 'Description',
    startingPrice: 100.5,
    closesAt: new Date('2027-01-15T19:00').toISOString(),
    status: 'ready',
  });
  expect(localDateTime(lotInput(form).closesAt)).toBe('2027-01-15T19:00');
  expect(localDateTime()).toBe('');
});
it('rejects invalid numbers and dates before serialization', () => {
  const form = new FormData();
  expect(Object.values(lotErrors(form)).every(Boolean)).toBe(true);
  form.set('lotNumber', '1.5');
  form.set('startingPrice', 'Infinity');
  form.set('closesAt', 'invalid');
  expect(lotErrors(form)).toMatchObject({
    lotNumber: expect.any(String),
    startingPrice: expect.any(String),
    closesAt: expect.any(String),
  });
  const valid = validForm();
  valid.set('status', 'draft');
  expect(lotInput(valid).status).toBe('draft');
});
