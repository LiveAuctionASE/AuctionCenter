import { sampleAuctions, sampleLots } from '../services/sampleData';
import type { Role, User } from '../types/auth';
import type { DemoAccount, DemoState } from './types';
export const demoStorageKey = 'livebid.demo.v1';
export const sessionKey = 'livebid.demo.session';
export const demoPassword = 'Demo1234!';
// Only a comparison digest for made-up demo credentials. Never a production password implementation.
export async function demoDigest(password: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(password),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
export function publicUser(account: DemoAccount): User {
  const { id, name, email, roles, status } = account;
  return { id, name, email, roles, status };
}
export function currentAccount(state: DemoState, sessions: Storage) {
  const session: { id?: string; version?: number } = JSON.parse(
    sessions.getItem(sessionKey) ?? '{}',
  );
  return state.accounts.find(
    (account) =>
      account.id === session.id &&
      account.status === 'active' &&
      account.sessionVersion === session.version,
  );
}
export function startSession(account: DemoAccount, sessions: Storage) {
  sessions.setItem(
    sessionKey,
    JSON.stringify({ id: account.id, version: account.sessionVersion }),
  );
}
export function endSession(sessions: Storage) {
  sessions.removeItem(sessionKey);
}
export async function seedDemo(now: number): Promise<DemoState> {
  const hash = await demoDigest(demoPassword);
  const roles: Role[] = ['bidder', 'cataloguer', 'auction-manager', 'admin'];
  const day = 86_400_000;
  const auctions = sampleAuctions.map((auction) => ({
    ...auction,
    status: auction.id === 'a3' ? ('draft' as const) : ('published' as const),
    startsAt: new Date(
      now + (auction.id === 'a3' ? 2 * day : -day),
    ).toISOString(),
    endsAt: new Date(now + (auction.id === 'a3' ? 3 * day : day)).toISOString(),
  }));
  return {
    version: 3,
    accounts: roles.map((role) => ({
      id: `demo-${role}`,
      name: `Demo ${role}`,
      email: `${role}@demo.test`,
      roles: [role],
      status: 'active',
      passwordHash: hash,
      sessionVersion: 1,
    })),
    auctions,
    lots: [
      ...sampleLots.map((lot) => ({
        ...lot,
        status: 'published' as const,
        closesAt: new Date(now + day / 2).toISOString(),
        conditionReport: lot.conditionReport ?? '',
        estimateLow: lot.estimateLow ?? lot.startingPrice,
        estimateHigh: lot.estimateHigh ?? lot.startingPrice * 2,
        reservePrice: null,
        photos: lot.photos ?? [],
        mainPhotoId: lot.mainPhotoId ?? null,
      })),
      {
        id: 'l8',
        auctionId: 'a3',
        lotNumber: 1,
        title: 'Draft lounge chair',
        description: 'Prepare this demo lot before publication.',
        startingPrice: 100,
        closesAt: new Date(now + 2.5 * day).toISOString(),
        status: 'draft',
        conditionReport: 'Light wear on the armrests.',
        estimateLow: 150,
        estimateHigh: 300,
        reservePrice: null,
        photos: [],
        mainPhotoId: null,
      },
    ],
    terms: {
      a1: {
        version: 'demo-terms-1',
        text: 'Demo auction terms: bids are binding and lots are sold as described.',
      },
      a2: {
        version: 'demo-terms-1',
        text: 'Demo auction terms: inspect the description before bidding.',
      },
    },
    uploads: [],
    registrations: [],
    disputes: [],
    outbox: [],
    bids: [],
  };
}
export async function loadDemo(storage: Storage, now: number) {
  try {
    const state = JSON.parse(
      storage.getItem(demoStorageKey) ?? 'null',
    ) as DemoState | null;
    // Older demo data lacks the sample lot details and photos, so it is reseeded.
    if (state?.version === 3 && Array.isArray(state.accounts)) return state;
  } catch {
    /* Reset an invalid demo save. */
  }
  const state = await seedDemo(now);
  storage.setItem(demoStorageKey, JSON.stringify(state));
  return state;
}
