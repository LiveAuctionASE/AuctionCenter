import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LotDetailsPage } from '../../src/pages/LotDetailsPage';
import { getAuction, getLot } from '../../src/services/auctionService';
import { sampleAuctions, sampleLots } from '../../src/services/sampleData';
import type { Lot } from '../../src/types/auction';
// The browser tests use the built-in sample data, which never fails and never
// contains a reserve, so those cases are checked here with a mocked service.
vi.mock('../../src/services/auctionService', () => ({
  getAuction: vi.fn(),
  getLot: vi.fn(),
}));
// Registration and bidding have their own tests.
vi.mock('../../src/components/organisms/AuctionAccessPanel', () => ({
  AuctionAccessPanel: () => null,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let container: HTMLDivElement;
const auction = sampleAuctions[0];
const scooter = sampleLots[0];
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.mocked(getAuction).mockResolvedValue(auction);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.resetAllMocks();
});
async function render(url = '/auctions/a1/lots/l1') {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        // A new address needs a new router.
        { key: url, initialEntries: [url] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/auctions/:auctionId/lots/:lotId',
            element: createElement(LotDetailsPage),
          }),
        ),
      ),
    );
  });
}
const text = () => container.textContent ?? '';
const heading = () => container.querySelector('h1')?.textContent;
function fact(label: string) {
  const term = [...container.querySelectorAll('dt')].find(
    (item) => item.textContent === label,
  );
  return term?.nextElementSibling?.textContent;
}

it('never shows a reserve price, even when a response contains one', async () => {
  const withReserve = { ...scooter, reservePrice: 3333 } as Lot;
  vi.mocked(getLot).mockResolvedValue(withReserve);
  await render();

  expect(heading()).toBe('Italian scooter, 1966');
  expect(fact('Starting price')).toBe('€2,500.00');
  expect(text()).not.toMatch(/3,?333/);
  expect(text().toLowerCase()).not.toContain('reserve');
});

it('a failed request shows an error with Try again', async () => {
  vi.mocked(getLot)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(scooter);
  await render();

  const alert = container.querySelector('[role="alert"]');
  expect(alert?.textContent).toContain('Could not load the lot');
  const retry = [...alert!.querySelectorAll('button')].find(
    (button) => button.textContent === 'Try again',
  );
  await act(async () => retry!.click());
  expect(getLot).toHaveBeenCalledTimes(2);
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(heading()).toBe('Italian scooter, 1966');
});

it('a lot without a condition report, estimate or photos still shows its details', async () => {
  vi.mocked(getLot).mockResolvedValue({
    id: 'l9',
    auctionId: 'a1',
    lotNumber: 9,
    title: 'Spare wheel',
    description: 'A spare wheel.',
    startingPrice: 40,
    closesAt: '2027-01-15T19:30:00Z',
    conditionReport: ' ',
  });
  await render('/auctions/a1/lots/l9');

  expect(heading()).toBe('Spare wheel');
  expect(text()).toContain(
    'No condition report has been provided for this lot.',
  );
  expect(fact('Estimate')).toBeUndefined();
  expect(fact('Starting price')).toBe('€40.00');
  const image = container.querySelector('.lot-gallery img');
  expect(image?.getAttribute('src')).toBe('/images/lot-placeholder.svg');
  expect(container.querySelector('.lot-thumbnails')).toBeNull();
});

it('a lot of another auction, or a missing one, is not found', async () => {
  vi.mocked(getLot).mockResolvedValue(scooter);
  await render('/auctions/a2/lots/l1');
  expect(heading()).toBe('Lot not found');

  vi.mocked(getLot).mockResolvedValue(null);
  await render('/auctions/a1/lots/gone');
  expect(heading()).toBe('Lot not found');
  const back = container.querySelector('a');
  expect(back?.getAttribute('href')).toBe('/auctions/a1');
});
