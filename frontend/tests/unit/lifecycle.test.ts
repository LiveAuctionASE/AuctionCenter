import { expect, it } from 'vitest';
import {
  auctionLifecycle,
  lifecycleLabels,
  lotPhase,
  publicLifecycleLabels,
} from '../../src/utils/lifecycle';

const auction = {
  startsAt: '2027-01-15T17:00:00Z',
  endsAt: '2027-01-15T20:00:00Z',
};
const lot = { closesAt: '2027-01-15T19:00:00Z' };
const at = (iso: string) => new Date(iso).getTime();

it('uses the lifecycle the backend sends, whatever the times say', () => {
  for (const lifecycle of [
    'draft',
    'published',
    'open',
    'closing',
    'closed',
  ] as const)
    expect(
      auctionLifecycle({ ...auction, lifecycle }, at('2030-01-01T00:00:00Z')),
    ).toBe(lifecycle);
});

it('without one, works it out from the status and times', () => {
  const draft = { ...auction, status: 'draft' as const };
  expect(auctionLifecycle(draft, at('2027-01-15T18:00:00Z'))).toBe('draft');
  expect(auctionLifecycle(auction, at('2027-01-15T16:59:59Z'))).toBe(
    'published',
  );
  expect(auctionLifecycle(auction, at('2027-01-15T17:00:00Z'))).toBe('open');
  expect(auctionLifecycle(auction, at('2027-01-15T20:00:00Z'))).toBe('closed');
  const closed = { ...auction, status: 'closed' as const };
  expect(auctionLifecycle(closed, at('2027-01-15T18:00:00Z'))).toBe('closed');
});

it('a lot follows its auction and closes at its own closing time', () => {
  expect(lotPhase(lot, auction, at('2027-01-15T16:00:00Z'))).toBe('upcoming');
  expect(lotPhase(lot, auction, at('2027-01-15T18:00:00Z'))).toBe('open');
  expect(lotPhase(lot, auction, at('2027-01-15T19:00:00Z'))).toBe('closed');
  const closing = { ...auction, lifecycle: 'closing' as const };
  expect(lotPhase(lot, closing, at('2027-01-15T18:30:00Z'))).toBe('open');
  const closed = { ...auction, lifecycle: 'closed' as const };
  expect(lotPhase(lot, closed, at('2027-01-15T18:00:00Z'))).toBe('closed');
  const published = { ...auction, lifecycle: 'published' as const };
  expect(lotPhase(lot, published, at('2027-01-15T18:00:00Z'))).toBe('upcoming');
});

it('uses the current time by default', () => {
  const past = {
    startsAt: '2000-01-01T00:00:00Z',
    endsAt: '2000-01-02T00:00:00Z',
  };
  expect(auctionLifecycle(past)).toBe('closed');
  expect(lotPhase({ closesAt: '2000-01-01T12:00:00Z' }, past)).toBe('closed');
});

it('names every state for managers and for visitors', () => {
  expect(Object.values(lifecycleLabels)).toEqual([
    'Draft',
    'Published',
    'Open',
    'Closing',
    'Closed',
  ]);
  expect(publicLifecycleLabels.published).toBe('Upcoming');
  expect(publicLifecycleLabels.open).toBe('Open for bidding');
  expect(publicLifecycleLabels.closed).toBe('Ended');
});
