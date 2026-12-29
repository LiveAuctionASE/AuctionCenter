import type { Auction, Lot } from '../types/auction';

// Sample data used until the backend API exists. Times are in UTC. The sample
// photos are simple drawings in public/images/samples.
export const sampleLots: Lot[] = [
  {
    id: 'l1',
    auctionId: 'a1',
    lotNumber: 1,
    title: 'Italian scooter, 1966',
    description: 'Restored two-stroke scooter in original light blue paint.',
    startingPrice: 2500,
    closesAt: '2027-01-15T19:00:00Z',
    conditionReport:
      'Restored in 2019. Original light blue paint with small chips on the leg shield.\nThe engine starts and runs; serviced in 2026.',
    estimateLow: 3000,
    estimateHigh: 4500,
    photos: [
      { id: 'l1-front', url: '/images/samples/scooter-front.svg' },
      { id: 'l1-side', url: '/images/samples/scooter-side.svg' },
      { id: 'l1-detail', url: '/images/samples/scooter-detail.svg' },
    ],
    mainPhotoId: 'l1-side',
    imageUrl: '/images/samples/scooter-side.svg',
  },
  {
    id: 'l2',
    auctionId: 'a1',
    lotNumber: 2,
    title: 'Touring motorcycle, 1972',
    description: 'Twin-cylinder touring motorcycle with service history.',
    startingPrice: 4800,
    closesAt: '2027-01-15T19:10:00Z',
    conditionReport:
      'Runs and rides. Service history since 1990.\nSome surface rust on the exhaust.',
    estimateLow: 5500,
    estimateHigh: 7000,
  },
  {
    id: 'l3',
    auctionId: 'a1',
    lotNumber: 3,
    title: 'Leather riding jacket',
    description: 'Brown leather jacket, size M, light signs of wear.',
    startingPrice: 150,
    closesAt: '2027-01-15T19:20:00Z',
    conditionReport: 'Light wear on the elbows. Lining and zip intact.',
    estimateLow: 200,
    estimateHigh: 350,
  },
  {
    id: 'l4',
    auctionId: 'a1',
    lotNumber: 4,
    title: 'Chrome headlamp set',
    description: 'Pair of chrome headlamps for classic motorcycles.',
    startingPrice: 90,
    closesAt: '2027-01-15T19:30:00Z',
    conditionReport:
      'Small pitting on one chrome rim. Both lenses without cracks.',
    estimateLow: 120,
    estimateHigh: 200,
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
    conditionReport:
      'Serviced in 2026 and keeps good time. The bezel insert has faded slightly.',
    estimateLow: 1500,
    estimateHigh: 2200,
  },
  {
    id: 'l6',
    auctionId: 'a2',
    lotNumber: 2,
    title: 'Gold pocket watch',
    description: 'Hand-wound pocket watch in an engraved gold case.',
    startingPrice: 900,
    closesAt: '2027-01-22T18:40:00Z',
    conditionReport:
      'Clear engraving on the case back. Small dent near the crown. Running.',
    estimateLow: 1100,
    estimateHigh: 1600,
    photos: [
      { id: 'l6-front', url: '/images/samples/pocket-watch-front.svg' },
      { id: 'l6-back', url: '/images/samples/pocket-watch-back.svg' },
    ],
    mainPhotoId: 'l6-front',
    imageUrl: '/images/samples/pocket-watch-front.svg',
  },
  {
    id: 'l7',
    auctionId: 'a2',
    lotNumber: 3,
    title: 'Silver bracelet',
    description: 'Handmade silver link bracelet, 19 cm.',
    startingPrice: 220,
    closesAt: '2027-01-22T18:50:00Z',
    conditionReport: 'Hallmarked silver with light surface scratches.',
    estimateLow: 250,
    estimateHigh: 400,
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
