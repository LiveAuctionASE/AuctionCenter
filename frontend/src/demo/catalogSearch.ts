import type { Lot } from '../types/auction';
import type { CatalogFilters, CatalogSort } from '../utils/catalogSearch';
type Compare = (a: Lot, b: Lot) => number;
// Case and accents are ignored, so "cafe" finds "Café".
const fold = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('en');
const byClosing: Compare = (a, b) =>
  Date.parse(a.closesAt) - Date.parse(b.closesAt);
const byTitle: Compare = (a, b) =>
  a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
const sorts: Record<CatalogSort, Compare> = {
  closing: byClosing,
  'price-asc': (a, b) => a.startingPrice - b.startingPrice,
  'price-desc': (a, b) => b.startingPrice - a.startingPrice,
  title: byTitle,
};
// What the backend's GET /lots does with valid filters, for demo mode. Every
// word must appear in the title or description; prices include both limits;
// ties are ordered by closing time, then title.
export function findLots<T extends Lot>(lots: T[], filters: CatalogFilters) {
  const words = fold(filters.search).split(/\s+/).filter(Boolean);
  const min = filters.minPrice ? Number(filters.minPrice) : -Infinity;
  const max = filters.maxPrice ? Number(filters.maxPrice) : Infinity;
  return lots
    .filter((lot) => {
      const text = fold(`${lot.title} ${lot.description}`);
      return (
        (!filters.auctionId || lot.auctionId === filters.auctionId) &&
        lot.startingPrice >= min &&
        lot.startingPrice <= max &&
        words.every((word) => text.includes(word))
      );
    })
    .sort(
      (a, b) =>
        sorts[filters.sort](a, b) ||
        byClosing(a, b) ||
        byTitle(a, b) ||
        a.id.localeCompare(b.id),
    );
}
