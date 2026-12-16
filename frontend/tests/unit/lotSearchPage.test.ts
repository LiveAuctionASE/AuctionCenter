import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LotSearchPage } from '../../src/pages/LotSearchPage';
import { getAuctions, searchLots } from '../../src/services/auctionService';
import { sampleAuctions } from '../../src/services/sampleData';
// The browser tests use the built-in sample auctions, which cannot fail,
// so the failed auction list is checked here with a mocked service.
vi.mock('../../src/services/auctionService', () => ({
  getAuctions: vi.fn(),
  searchLots: vi.fn(),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  vi.mocked(searchLots).mockResolvedValue([]);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.resetAllMocks();
});
async function render(url: string) {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [url] },
        createElement(LotSearchPage),
      ),
    );
  });
}
const alert = () => container.querySelector('[role="alert"]');
function auctionSelect() {
  const label = [...container.querySelectorAll('label')].find(
    (item) => item.textContent === 'Auction',
  );
  return document.getElementById(label!.htmlFor) as HTMLSelectElement;
}

it('a failed auction list shows an error with Try again, and the search still works', async () => {
  vi.mocked(getAuctions)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(sampleAuctions);
  await render('/lots?auctionId=a1');

  expect(alert()?.textContent).toContain('Could not load the auction list');
  expect(alert()?.textContent).toContain(
    'You can still search lots in all auctions.',
  );
  // The chosen auction stays selected and is not shown as still loading.
  expect(auctionSelect().value).toBe('a1');
  expect(auctionSelect().selectedOptions[0].textContent).toBe(
    'Selected auction',
  );
  expect(searchLots).toHaveBeenCalledWith(
    expect.objectContaining({ auctionId: 'a1' }),
  );

  const retry = [...alert()!.querySelectorAll('button')].find(
    (button) => button.textContent === 'Try again',
  );
  await act(async () => retry!.click());
  expect(getAuctions).toHaveBeenCalledTimes(2);
  expect(alert()).toBeNull();
  expect(auctionSelect().selectedOptions[0].textContent).toBe(
    'Classic vehicles',
  );
});

it('shows no error while the auction list loads or after it loaded', async () => {
  let finish: (auctions: typeof sampleAuctions) => void = () => {};
  vi.mocked(getAuctions).mockReturnValueOnce(
    new Promise((resolve) => (finish = resolve)),
  );
  await render('/lots?auctionId=a1');
  expect(alert()).toBeNull();
  expect(auctionSelect().selectedOptions[0].textContent).toBe(
    'Loading auctions…',
  );
  await act(async () => finish(sampleAuctions));
  expect(alert()).toBeNull();
  expect(auctionSelect().selectedOptions[0].textContent).toBe(
    'Classic vehicles',
  );
});
