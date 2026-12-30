import type { Auction, AuctionLifecycle, Lot } from '../types/auction';
// Where an auction or lot is in its lifecycle. The backend's lifecycle is
// authoritative. Responses without one, such as the sample data, fall back to
// the status and times; closing needs every lot's closing time, so the fallback
// never says closing. Live prices, countdowns and leading/outbid status belong
// to the live-bidding feature.
export type LotPhase = 'upcoming' | 'open' | 'closed';
type AuctionTimes = Pick<
  Auction,
  'startsAt' | 'endsAt' | 'status' | 'lifecycle'
>;

// The names auction managers see.
export const lifecycleLabels: Record<AuctionLifecycle, string> = {
  draft: 'Draft',
  published: 'Published',
  open: 'Open',
  closing: 'Closing',
  closed: 'Closed',
};
// The names visitors and bidders see. Drafts are never public.
export const publicLifecycleLabels: Record<AuctionLifecycle, string> = {
  draft: 'Draft',
  published: 'Upcoming',
  open: 'Open for bidding',
  closing: 'Closing',
  closed: 'Ended',
};
export const lotPhaseLabels: Record<LotPhase, string> = {
  upcoming: 'Upcoming',
  open: 'Open for bidding',
  closed: 'Closed',
};

const time = (iso: string) => new Date(iso).getTime();

export function auctionLifecycle(
  auction: AuctionTimes,
  now = Date.now(),
): AuctionLifecycle {
  if (auction.lifecycle) return auction.lifecycle;
  if (auction.status === 'draft') return 'draft';
  if (auction.status === 'closed' || now >= time(auction.endsAt))
    return 'closed';
  return now < time(auction.startsAt) ? 'published' : 'open';
}

// A lot closes at its own closing time, or when its auction has closed.
export function lotPhase(
  lot: Pick<Lot, 'closesAt'>,
  auction: AuctionTimes,
  now = Date.now(),
): LotPhase {
  const lifecycle = auctionLifecycle(auction, now);
  if (lifecycle === 'closed' || now >= time(lot.closesAt)) return 'closed';
  return lifecycle === 'open' || lifecycle === 'closing' ? 'open' : 'upcoming';
}
