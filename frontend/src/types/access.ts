import type { Auction, Lot } from './auction';
import type { AccountStatus, Role, User } from './auth';
export type AuctionTerms = { version: string; text: string };
export type RegistrationStatus =
  'pending' | 'approved' | 'rejected' | 'revoked';
export type AuctionRegistration = {
  id: string;
  userId: string;
  bidderName: string;
  bidderEmail: string;
  termsVersion: string;
  acceptedAt: string;
  status: RegistrationStatus;
  reason?: string;
};
export type Dispute = {
  id: string;
  userId: string;
  bidderName: string;
  message: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolution?: string;
};
export type ManagedAuction = Auction & {
  status: 'draft' | 'published' | 'closed';
};
export type AuctionInput = Pick<
  Auction,
  'title' | 'description' | 'startsAt' | 'endsAt'
>;
export type LotPhoto = { id: string; url: string };
// Staff-only lot. reservePrice must never appear in public API responses.
export type CatalogueLot = Lot & {
  status: 'draft' | 'ready' | 'published';
  conditionReport: string;
  estimateLow: number;
  estimateHigh: number;
  reservePrice: number | null;
  photos: LotPhoto[];
  mainPhotoId: string | null;
};
export type LotInput = Omit<
  CatalogueLot,
  'id' | 'imageUrl' | 'status' | 'photos'
> & {
  status: 'draft' | 'ready';
  photoIds: string[];
};
export type AccountAccess = { roles: Role[]; status: AccountStatus };
export type AdminAccount = User;
export type BidReceipt = { id: string; amount: number };
