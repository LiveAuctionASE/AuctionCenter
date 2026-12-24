import { expect, it } from 'vitest';
import { auctionPhase, lotPhase } from '../../src/utils/lifecycle';

const auction = {
  startsAt: '2027-01-15T17:00:00Z',
  endsAt: '2027-01-15T20:00:00Z',
};
const lot = { closesAt: '2027-01-15T19:00:00Z' };
const at = (iso: string) => new Date(iso).getTime();

it('an auction is upcoming before its start, open while it runs and ended from its end', () => {
  expect(auctionPhase(auction, at('2027-01-15T16:59:59Z'))).toBe('upcoming');
  expect(auctionPhase(auction, at('2027-01-15T17:00:00Z'))).toBe('open');
  expect(auctionPhase(auction, at('2027-01-15T19:59:59Z'))).toBe('open');
  expect(auctionPhase(auction, at('2027-01-15T20:00:00Z'))).toBe('ended');
});

it('a closed auction has ended even before its end time', () => {
  const closed = { ...auction, status: 'closed' as const };
  expect(auctionPhase(closed, at('2027-01-15T18:00:00Z'))).toBe('ended');
  expect(lotPhase(lot, closed, at('2027-01-15T18:00:00Z'))).toBe('closed');
});

it('a lot follows its auction and closes at its own closing time', () => {
  expect(lotPhase(lot, auction, at('2027-01-15T16:00:00Z'))).toBe('upcoming');
  expect(lotPhase(lot, auction, at('2027-01-15T18:00:00Z'))).toBe('open');
  expect(lotPhase(lot, auction, at('2027-01-15T19:00:00Z'))).toBe('closed');
  expect(lotPhase(lot, auction, at('2027-01-15T21:00:00Z'))).toBe('closed');
});

it('uses the current time by default', () => {
  const past = {
    startsAt: '2000-01-01T00:00:00Z',
    endsAt: '2000-01-02T00:00:00Z',
  };
  expect(auctionPhase(past)).toBe('ended');
  expect(lotPhase({ closesAt: '2000-01-01T12:00:00Z' }, past)).toBe('closed');
});
