import { expect, it } from 'vitest';
import {
  formatDateTime,
  formatPrice,
  formatPriceRange,
} from '../../src/utils/format';

it('formats euro amounts with cents, including zero and fractional prices', () => {
  expect(formatPrice(0)).toBe('€0.00');
  expect(formatPrice(2500)).toBe('€2,500.00');
  expect(formatPrice(12.5)).toBe('€12.50');
});

it('formats an estimate as a euro range', () => {
  expect(formatPriceRange(3000, 4500)).toBe('€3,000.00 – €4,500.00');
});

it('formats times in the browser time zone and names that zone', () => {
  const iso = '2027-01-15T19:00:00Z';
  const zone = new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' })
    .formatToParts(new Date(iso))
    .find((part) => part.type === 'timeZoneName')?.value;
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
  expect(formatDateTime(iso)).toMatch(/^1[56] Jan 2027, /);
  expect(formatDateTime(iso)).toContain(time);
  expect(formatDateTime(iso).endsWith(` ${zone}`)).toBe(true);
});
