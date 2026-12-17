import type { Auction, Lot } from '../types/auction';
// Where a public auction or lot is in its lifecycle, worked out from its times.
// A closed auction is ended even before its end time. Live prices, countdowns
// and leading/outbid status belong to the live-bidding feature.
export type AuctionPhase = 'upcoming' | 'open' | 'ended';
export type LotPhase = 'upcoming' | 'open' | 'closed';
type AuctionTimes = Pick<Auction, 'startsAt' | 'endsAt' | 'status'>;

export const auctionPhaseLabels: Record<AuctionPhase, string> = {
  upcoming: 'Upcoming',
  open: 'Open for bidding',
  ended: 'Ended',
};
export const lotPhaseLabels: Record<LotPhase, string> = {
  upcoming: 'Upcoming',
  open: 'Open for bidding',
  closed: 'Closed',
};

const time = (iso: string) => new Date(iso).getTime();

export function auctionPhase(
  auction: AuctionTimes,
  now = Date.now(),
): AuctionPhase {
  if (auction.status === 'closed' || now >= time(auction.endsAt))
    return 'ended';
  return now < time(auction.startsAt) ? 'upcoming' : 'open';
}

export function lotPhase(
  lot: Pick<Lot, 'closesAt'>,
  auction: AuctionTimes,
  now = Date.now(),
): LotPhase {
  const phase = auctionPhase(auction, now);
  if (phase === 'ended' || now >= time(lot.closesAt)) return 'closed';
  return phase;
}
