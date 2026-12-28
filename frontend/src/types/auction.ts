// Public auctions only ever have the status published or closed.
export type AuctionStatus = 'draft' | 'published' | 'closed';

export type Auction = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  lotCount: number;
  status?: AuctionStatus;
};

export type LotPhoto = { id: string; url: string };

// The public lot. The extra details are optional, so a lot without them still
// shows; the reserve price is never part of it.
export type Lot = {
  id: string;
  auctionId: string;
  lotNumber: number;
  title: string;
  description: string;
  imageUrl?: string;
  startingPrice: number;
  closesAt: string;
  conditionReport?: string;
  estimateLow?: number;
  estimateHigh?: number;
  photos?: LotPhoto[];
  mainPhotoId?: string | null;
};
