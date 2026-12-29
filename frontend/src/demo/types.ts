import type { User } from '../types/auth';
import type {
  AuctionRegistration,
  AuctionTerms,
  CatalogueLot,
  Dispute,
  LotPhoto,
  ManagedAuction,
} from '../types/access';
export type DemoAccount = User & {
  passwordHash: string;
  sessionVersion: number;
};
export type DemoMail = {
  token: string;
  userId: string;
  email: string;
  expiresAt: number;
  used: boolean;
};
export type DemoState = {
  version: 3;
  accounts: DemoAccount[];
  auctions: ManagedAuction[];
  lots: CatalogueLot[];
  // Uploaded photos that are not attached to a saved lot yet.
  uploads: LotPhoto[];
  terms: Record<string, AuctionTerms>;
  registrations: (AuctionRegistration & { auctionId: string })[];
  disputes: (Dispute & { auctionId: string })[];
  outbox: DemoMail[];
  bids: { id: string; lotId: string; userId: string; amount: number }[];
};
export type DemoContext = {
  state: DemoState;
  body: Record<string, unknown>;
  query: Record<string, string | number>;
  sessions: Storage;
  now: number;
};
export type DemoRoute = {
  method: string;
  path: RegExp;
  handle: (
    ctx: DemoContext,
    match: RegExpMatchArray,
  ) => unknown | Promise<unknown>;
};
export type DemoOverview = { accounts: User[]; outbox: DemoMail[] };
