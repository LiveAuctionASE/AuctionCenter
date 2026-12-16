import { isAxiosError } from 'axios';
import type { Auction, Lot } from '../types/auction';
import { sampleAuctions, sampleLots } from './sampleData';
import { apiClient } from './apiClient';
import { env } from '../config/env';
async function getOrNull<T>(path: string): Promise<T | null> {
  try {
    return (await apiClient.get<T>(path)).data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}
export async function getAuctions(): Promise<Auction[]> {
  return env.useSampleAuctions
    ? sampleAuctions
    : (await apiClient.get<Auction[]>('/auctions')).data;
}
export async function getAuction(id: string): Promise<Auction | null> {
  return env.useSampleAuctions
    ? (sampleAuctions.find((auction) => auction.id === id) ?? null)
    : getOrNull<Auction>(`/auctions/${encodeURIComponent(id)}`);
}
export async function getAuctionLots(id: string): Promise<Lot[]> {
  return env.useSampleAuctions
    ? sampleLots.filter((lot) => lot.auctionId === id)
    : (await apiClient.get<Lot[]>(`/auctions/${encodeURIComponent(id)}/lots`))
        .data;
}
export async function getLot(id: string): Promise<Lot | null> {
  return env.useSampleAuctions
    ? (sampleLots.find((lot) => lot.id === id) ?? null)
    : getOrNull<Lot>(`/lots/${encodeURIComponent(id)}`);
}
