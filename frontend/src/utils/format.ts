const priceFormat = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
});

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatPrice(amount: number) {
  return priceFormat.format(amount);
}

export function formatDateTime(isoDate: string) {
  return dateTimeFormat.format(new Date(isoDate));
}
