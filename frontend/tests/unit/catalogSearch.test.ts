import { expect, it } from 'vitest';
import {
  apiParams,
  defaultFilters,
  filterErrors,
  filterParams,
  hasFilterErrors,
  readFilters,
  type CatalogFilters,
} from '../../src/utils/catalogSearch';
import { findLots } from '../../src/demo/catalogSearch';
import { auctionRoutes } from '../../src/demo/auctionRoutes';
import type { DemoContext, DemoState } from '../../src/demo/types';
import type { Lot } from '../../src/types/auction';
const filters = (values: Partial<CatalogFilters>) => ({
  ...defaultFilters,
  ...values,
});
const fromUrl = (address: string) => {
  const params = new URLSearchParams(address);
  return readFilters((name) => params.get(name));
};
it('reads the address bar safely', () => {
  expect(fromUrl('')).toEqual(defaultFilters);
  expect(
    fromUrl(
      `search=%20watch%20&auctionId=a2&minPrice=9,5&maxPrice=%2010&sort=title`,
    ),
  ).toEqual({
    search: 'watch',
    auctionId: 'a2',
    minPrice: '9.5',
    maxPrice: '10',
    sort: 'title',
  });
  expect(fromUrl('sort=cheapest').sort).toBe('closing');
  expect(fromUrl(`search=${'a'.repeat(150)}`).search).toHaveLength(100);
});
it('puts only chosen values in the address and always sends the sort to the API', () => {
  expect(filterParams(defaultFilters)).toEqual({});
  const chosen = filters({ search: ' watch ', minPrice: '100', sort: 'title' });
  expect(filterParams(chosen)).toEqual({
    search: 'watch',
    minPrice: '100',
    sort: 'title',
  });
  expect(apiParams(defaultFilters)).toEqual({ sort: 'closing' });
  expect(apiParams(filters({ auctionId: 'a1' }))).toEqual({
    sort: 'closing',
    auctionId: 'a1',
  });
});
it('checks prices and the price range', () => {
  const invalid =
    'Enter a price of 0 or more with at most two decimal places, for example 250 or 99.50.';
  expect(filterErrors(defaultFilters)).toEqual({});
  expect(
    hasFilterErrors(
      filterErrors(filters({ minPrice: '0', maxPrice: '99.50' })),
    ),
  ).toBe(false);
  expect(filterErrors(filters({ minPrice: 'abc', maxPrice: '1.234' }))).toEqual(
    { minPrice: invalid, maxPrice: invalid },
  );
  for (const price of ['-1', '1e3', '.5', '1234567890'])
    expect(filterErrors(filters({ maxPrice: price })).maxPrice).toBe(invalid);
  const range = filterErrors(filters({ minPrice: '500', maxPrice: '100' }));
  expect(range).toEqual({
    minPrice: 'The lowest price cannot be higher than the highest price.',
  });
  expect(hasFilterErrors(range)).toBe(true);
  expect(
    filterErrors(filters({ minPrice: '100', maxPrice: '100' })).minPrice,
  ).toBeUndefined();
});
const lot = (id: string, values: Partial<Lot>): Lot => ({
  id,
  auctionId: 'a1',
  lotNumber: 1,
  title: id,
  description: '',
  startingPrice: 100,
  closesAt: '2027-01-15T19:00:00Z',
  ...values,
});
const lots = [
  lot('l1', {
    title: 'Café chair',
    description: 'Bentwood chair',
    startingPrice: 300,
    closesAt: '2027-01-15T19:30:00Z',
  }),
  lot('l2', {
    title: 'Oak table',
    description: 'Seats six',
    startingPrice: 900,
    closesAt: '2027-01-15T19:00:00Z',
  }),
  lot('l3', {
    auctionId: 'a2',
    title: 'Pocket watch',
    description: 'Gold case',
    startingPrice: 300,
    closesAt: '2027-01-15T19:00:00Z',
  }),
];
const ids = (found: Lot[]) => found.map((item) => item.id);
it('finds lots by every word, ignoring case and accents', () => {
  expect(ids(findLots(lots, filters({ search: 'CAFE bentwood' })))).toEqual([
    'l1',
  ]);
  expect(ids(findLots(lots, filters({ search: 'chair gold' })))).toEqual([]);
  expect(ids(findLots(lots, filters({ auctionId: 'a2' })))).toEqual(['l3']);
  expect(
    ids(findLots(lots, filters({ minPrice: '300', maxPrice: '300' }))),
  ).toEqual(['l3', 'l1']);
});
it('sorts lots four ways with stable tie-breaks', () => {
  const sorted = (sort: CatalogFilters['sort']) =>
    ids(findLots(lots, filters({ sort })));
  // Same closing time: title decides (Oak before Pocket).
  expect(sorted('closing')).toEqual(['l2', 'l3', 'l1']);
  expect(sorted('price-asc')).toEqual(['l3', 'l1', 'l2']);
  expect(sorted('price-desc')).toEqual(['l2', 'l3', 'l1']);
  expect(sorted('title')).toEqual(['l1', 'l2', 'l3']);
  const twins = [lot('b', {}), lot('a', {})];
  expect(ids(findLots(twins, defaultFilters))).toEqual(['a', 'b']);
});
it('the demo search returns only published lots of published auctions, without private fields', async () => {
  const route = auctionRoutes.find(
    (item) => item.method === 'get' && item.path.test('/lots'),
  )!;
  const state = {
    auctions: [
      { id: 'a1', status: 'published' },
      { id: 'a2', status: 'draft' },
    ],
    lots: [
      { ...lots[0], status: 'published', reservePrice: 500, photos: [] },
      { ...lots[1], status: 'draft', reservePrice: null, photos: [] },
      { ...lots[2], status: 'published', reservePrice: null, photos: [] },
    ],
  } as unknown as DemoState;
  const search = async (query: DemoContext['query']) =>
    route.handle(
      { state, query, body: {}, sessions: sessionStorage, now: 0 },
      '/lots'.match(route.path)!,
    );
  const found = (await search({ sort: 'closing' })) as Lot[];
  expect(ids(found)).toEqual(['l1']);
  expect(found[0]).not.toHaveProperty('reservePrice');
  expect(found[0]).not.toHaveProperty('status');
  await expect(search({ minPrice: 5, maxPrice: 1 })).rejects.toMatchObject({
    status: 422,
  });
  await expect(search({ sort: 'cheapest' })).rejects.toMatchObject({
    status: 422,
  });
});
