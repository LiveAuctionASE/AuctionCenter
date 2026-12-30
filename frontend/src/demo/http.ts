import type { AuctionLifecycle } from '../types/auction';
import type { CatalogueLot, ManagedAuction } from '../types/access';
import type { Role } from '../types/auth';
import type { DemoContext } from './types';
import { currentAccount } from './store';
export class DemoError extends Error {
  readonly status: number;
  readonly code: string;
  // Sent in the response body next to the code, such as publication problems.
  readonly details: Record<string, unknown>;
  constructor(status: number, code: string, details = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export function check(
  condition: unknown,
  status = 422,
  code = 'INVALID_INPUT',
): asserts condition {
  if (!condition) throw new DemoError(status, code);
}
export function value(ctx: DemoContext, key: string) {
  return String(ctx.body[key] ?? '').trim();
}
export function password(ctx: DemoContext, key = 'password') {
  return String(ctx.body[key] ?? '');
}
export function requireUser(ctx: DemoContext, roles?: Role[]) {
  const account = currentAccount(ctx.state, ctx.sessions);
  check(account, 401, 'SESSION_ENDED');
  if (roles)
    check(
      roles.some((role) => account.roles.includes(role)),
      403,
      'FORBIDDEN',
    );
  return account;
}
export function auctionFor(ctx: DemoContext, id: string, published = false) {
  const auction = ctx.state.auctions.find((item) => item.id === id);
  check(
    auction && (!published || auction.status === 'published'),
    404,
    'NOT_FOUND',
  );
  return auction;
}
// Worked out by the server from the status, the auction times and the lot
// closing times: closing starts when the first lot closes.
function lifecycleOf(
  auction: ManagedAuction,
  lots: CatalogueLot[],
  now: number,
): AuctionLifecycle {
  if (auction.status === 'draft') return 'draft';
  const closing = lots.map((lot) => Date.parse(lot.closesAt));
  const end = Date.parse(auction.endsAt);
  // Closed when the auction ends or its last lot has closed.
  const last = closing.length ? Math.min(end, Math.max(...closing)) : end;
  if (auction.status === 'closed' || now >= last) return 'closed';
  if (now >= Math.min(...closing)) return 'closing';
  return now >= Date.parse(auction.startsAt) ? 'open' : 'published';
}
export function auctionList(ctx: DemoContext) {
  return ctx.state.auctions.map((auction) => {
    const lots = ctx.state.lots.filter((lot) => lot.auctionId === auction.id);
    return {
      ...auction,
      lotCount: lots.length,
      lifecycle: lifecycleOf(auction, lots, ctx.now),
    };
  });
}
