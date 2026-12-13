import type { Auction, Lot } from '../types/auction';
import { sampleAuctions, sampleLots } from './sampleData';

// These functions return sample data until the backend API exists. To switch,
// import apiClient and replace each body with the call in its comment; the
// pages that use them stay the same. getAuction and getLot must resolve to null
// when the API answers 404, so the pages show "not found" instead of an error.

export async function getAuctions(): Promise<Auction[]> {
  // return (await apiClient.get<Auction[]>('/auctions')).data;
  return sampleAuctions;
}

export async function getAuction(auctionId: string): Promise<Auction | null> {
  // return (await apiClient.get<Auction>(`/auctions/${auctionId}`)).data;
  return sampleAuctions.find((auction) => auction.id === auctionId) ?? null;
}

export async function getAuctionLots(auctionId: string): Promise<Lot[]> {
  // return (await apiClient.get<Lot[]>(`/auctions/${auctionId}/lots`)).data;
  return sampleLots.filter((lot) => lot.auctionId === auctionId);
}

export async function getLot(lotId: string): Promise<Lot | null> {
  // return (await apiClient.get<Lot>(`/lots/${lotId}`)).data;
  return sampleLots.find((lot) => lot.id === lotId) ?? null;
}
