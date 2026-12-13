import type { Auction, Lot } from '../types/auction';

// Sample data used until the backend API exists. Times are in UTC.
export const sampleLots: Lot[] = [
  {
    id: 'l1',
    auctionId: 'a1',
    lotNumber: 1,
    title: 'Italian scooter, 1966',
    description: 'Restored two-stroke scooter in original light blue paint.',
    startingPrice: 2500,
    closesAt: '2027-01-15T19:00:00Z',
  },
  {
    id: 'l2',
    auctionId: 'a1',
    lotNumber: 2,
    title: 'Touring motorcycle, 1972',
    description: 'Twin-cylinder touring motorcycle with service history.',
    startingPrice: 4800,
    closesAt: '2027-01-15T19:10:00Z',
  },
  {
    id: 'l3',
    auctionId: 'a1',
    lotNumber: 3,
    title: 'Leather riding jacket',
    description: 'Brown leather jacket, size M, light signs of wear.',
    startingPrice: 150,
    closesAt: '2027-01-15T19:20:00Z',
  },
  {
    id: 'l4',
    auctionId: 'a1',
    lotNumber: 4,
    title: 'Chrome headlamp set',
    description: 'Pair of chrome headlamps for classic motorcycles.',
    startingPrice: 90,
    closesAt: '2027-01-15T19:30:00Z',
  },
  {
    id: 'l5',
    auctionId: 'a2',
    lotNumber: 1,
    title: 'Steel diving watch, 1971',
    description:
      'Automatic diving watch with rotating bezel, recently serviced.',
    startingPrice: 1200,
    closesAt: '2027-01-22T18:30:00Z',
  },
  {
    id: 'l6',
    auctionId: 'a2',
    lotNumber: 2,
    title: 'Gold pocket watch',
    description: 'Hand-wound pocket watch in an engraved gold case.',
    startingPrice: 900,
    closesAt: '2027-01-22T18:40:00Z',
  },
  {
    id: 'l7',
    auctionId: 'a2',
    lotNumber: 3,
    title: 'Silver bracelet',
    description: 'Handmade silver link bracelet, 19 cm.',
    startingPrice: 220,
    closesAt: '2027-01-22T18:50:00Z',
  },
];

const auctions: Omit<Auction, 'lotCount'>[] = [
  {
    id: 'a1',
    title: 'Classic vehicles',
    description:
      'Restored scooters, motorcycles, and parts from private collections.',
    startsAt: '2027-01-15T17:00:00Z',
    endsAt: '2027-01-15T20:00:00Z',
  },
  {
    id: 'a2',
    title: 'Watches and jewellery',
    description: 'Wristwatches, pocket watches, and vintage jewellery.',
    startsAt: '2027-01-22T17:00:00Z',
    endsAt: '2027-01-22T19:00:00Z',
  },
  {
    id: 'a3',
    title: 'Design furniture',
    description: 'Chairs, lamps, and tables from the 1950s to the 1970s.',
    startsAt: '2027-02-05T17:00:00Z',
    endsAt: '2027-02-05T20:00:00Z',
  },
];

export const sampleAuctions: Auction[] = auctions.map((auction) => ({
  ...auction,
  lotCount: sampleLots.filter((lot) => lot.auctionId === auction.id).length,
}));
