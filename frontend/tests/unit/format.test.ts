import { expect, it } from 'vitest';
import { formatDateTime, formatPrice } from '../../src/utils/format';

it('formats euro amounts with cents, including zero and fractional prices', () => {
  expect(formatPrice(0)).toBe('€0.00');
  expect(formatPrice(2500)).toBe('€2,500.00');
  expect(formatPrice(12.5)).toBe('€12.50');
});

it('formats auction closing times in the browser time zone', () => {
  const iso = '2027-01-15T19:00:00Z';
  const expected = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
  expect(formatDateTime(iso)).toBe(expected);
});
