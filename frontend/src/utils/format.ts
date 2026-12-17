const priceFormat = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
});

// Shown in the visitor's time zone, with its name, for example
// "15 Jan 2027, 18:00 CET".
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
});

export function formatPrice(amount: number) {
  return priceFormat.format(amount);
}

export function formatPriceRange(low: number, high: number) {
  return `${formatPrice(low)} – ${formatPrice(high)}`;
}

export function formatDateTime(isoDate: string) {
  return dateTimeFormat.format(new Date(isoDate));
}
