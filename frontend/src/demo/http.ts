import type { Role } from '../types/auth';
import type { DemoContext } from './types';
import { currentAccount } from './store';
export class DemoError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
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
export function auctionList(ctx: DemoContext) {
  return ctx.state.auctions.map((auction) => ({
    ...auction,
    lotCount: ctx.state.lots.filter((lot) => lot.auctionId === auction.id)
      .length,
  }));
}
