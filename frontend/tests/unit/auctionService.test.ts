import { beforeEach, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/services/apiClient';
import {
  getAuction,
  getAuctions,
  getAuctionLots,
  getLot,
  searchLots,
} from '../../src/services/auctionService';
import { defaultFilters } from '../../src/utils/catalogSearch';
vi.mock('../../src/config/env', () => ({ env: { useSampleAuctions: false } }));
vi.mock('../../src/services/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));
const get = vi.mocked(apiClient.get);
beforeEach(() => {
  get.mockReset();
});
it('reads public auctions and lots from the real API contract by default', async () => {
  get.mockResolvedValueOnce({ data: [{ id: 'real-auction' }] });
  await expect(getAuctions()).resolves.toEqual([{ id: 'real-auction' }]);
  get.mockResolvedValueOnce({ data: [{ id: 'real-lot' }] });
  await expect(getAuctionLots('real-auction')).resolves.toEqual([
    { id: 'real-lot' },
  ]);
  expect(get).toHaveBeenLastCalledWith('/auctions/real-auction/lots');
});
it('maps unavailable records to null and preserves operational failures', async () => {
  get.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
  await expect(getAuction('missing')).resolves.toBeNull();
  await expect(getLot('missing')).resolves.toBeNull();
  const failure = new Error('Offline');
  get.mockRejectedValue(failure);
  await expect(getLot('real')).rejects.toBe(failure);
});
it('searches public lots with only the chosen query parameters', async () => {
  get.mockResolvedValueOnce({ data: [{ id: 'found' }] });
  await expect(
    searchLots({ ...defaultFilters, search: ' watch ', maxPrice: '99,5' }),
  ).resolves.toEqual([{ id: 'found' }]);
  expect(get).toHaveBeenLastCalledWith('/lots', {
    params: { sort: 'closing', search: 'watch', maxPrice: '99.5' },
  });
});
