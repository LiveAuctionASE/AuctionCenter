export type Auction = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  lotCount: number;
};

export type Lot = {
  id: string;
  auctionId: string;
  lotNumber: number;
  title: string;
  description: string;
  imageUrl?: string;
  startingPrice: number;
  closesAt: string;
};
