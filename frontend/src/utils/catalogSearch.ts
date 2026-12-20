export const catalogSorts = [
  { value: 'closing', label: 'Closing time, soonest first' },
  { value: 'price-asc', label: 'Starting price, lowest first' },
  { value: 'price-desc', label: 'Starting price, highest first' },
  { value: 'title', label: 'Title, A to Z' },
] as const;
export type CatalogSort = (typeof catalogSorts)[number]['value'];
// What the visitor chose, as text from the form or the address bar.
export type CatalogFilters = {
  search: string;
  auctionId: string;
  minPrice: string;
  maxPrice: string;
  sort: CatalogSort;
};
export type CatalogFilterErrors = {
  minPrice?: string;
  maxPrice?: string;
};
export const defaultFilters: CatalogFilters = {
  search: '',
  auctionId: '',
  minPrice: '',
  maxPrice: '',
  sort: 'closing',
};
export const maxSearchLength = 100;
const filterNames = Object.keys(defaultFilters) as (keyof CatalogFilters)[];
const pricePattern = /^\d{1,9}(\.\d{1,2})?$/;
export function isCatalogSort(value: unknown): value is CatalogSort {
  return catalogSorts.some((sort) => sort.value === value);
}
// Reads filters from the address bar, the form or a request. Spaces are
// trimmed, a decimal comma becomes a point and an unknown sort is ignored.
export function readFilters(
  get: (name: string) => string | null | undefined,
): CatalogFilters {
  const text = (name: string) => (get(name) ?? '').trim();
  const sort = text('sort');
  return {
    search: text('search').slice(0, maxSearchLength),
    auctionId: text('auctionId'),
    minPrice: text('minPrice').replace(',', '.'),
    maxPrice: text('maxPrice').replace(',', '.'),
    sort: isCatalogSort(sort) ? sort : defaultFilters.sort,
  };
}
export function cleanFilters(filters: CatalogFilters) {
  return readFilters((name) => filters[name as keyof CatalogFilters]);
}
// Only the choices that differ from the default, so the default view has a
// plain address.
export function filterParams(filters: CatalogFilters): Record<string, string> {
  const clean = cleanFilters(filters);
  return Object.fromEntries(
    filterNames
      .filter((name) => clean[name] !== defaultFilters[name])
      .map((name) => [name, clean[name]]),
  );
}
// The API always gets the sort, so it never has to guess the default.
export function apiParams(filters: CatalogFilters) {
  return { sort: cleanFilters(filters).sort, ...filterParams(filters) };
}
function priceError(value: string) {
  return !value || pricePattern.test(value)
    ? undefined
    : 'Enter a price of 0 or more with at most two decimal places, for example 250 or 99.50.';
}
export function filterErrors(filters: CatalogFilters): CatalogFilterErrors {
  const minPrice = priceError(filters.minPrice);
  const maxPrice = priceError(filters.maxPrice);
  const bothValid = filters.minPrice && filters.maxPrice && !minPrice;
  if (bothValid && !maxPrice && +filters.minPrice > +filters.maxPrice)
    return {
      minPrice: 'The lowest price cannot be higher than the highest price.',
    };
  return { minPrice, maxPrice };
}
export function hasFilterErrors(errors: CatalogFilterErrors) {
  return Boolean(errors.minPrice || errors.maxPrice);
}
