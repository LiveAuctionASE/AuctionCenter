import type { Auction, AuctionStatus, Lot, LotPhoto } from './auction';
export type { LotPhoto };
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
// Lots close one after another in lot-number order: the first at
// firstClosesAt (UTC), each next one intervalMinutes later.
export type ClosingSchedule = {
  firstClosesAt: string;
  intervalMinutes: number;
};
export type ManagedAuction = Auction & {
  status: AuctionStatus;
  closingSchedule?: ClosingSchedule | null;
};
export type AuctionInput = Pick<
  Auction,
  'title' | 'description' | 'startsAt' | 'endsAt'
>;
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
// A lot as the auction manager sees it for scheduling.
export type ManagedLot = Pick<
  CatalogueLot,
  'id' | 'lotNumber' | 'title' | 'status' | 'closesAt'
>;
// One thing that prevents publication, found by the backend. lot names the
// affected lot; field names the missing information.
export type PublicationProblem = {
  code: string;
  field?: string;
  lot?: { id: string; lotNumber: number; title: string };
  message?: string;
};
export type PublicationCheck = {
  ready: boolean;
  problems: PublicationProblem[];
};
export type AccountAccess = { roles: Role[]; status: AccountStatus };
export type AdminAccount = User;
export type BidReceipt = { id: string; amount: number };
