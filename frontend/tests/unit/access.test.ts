import { describe, expect, it } from 'vitest';
import { hasRole, safeReturnTo } from '../../src/utils/access';
import { canBid, amountError } from '../../src/utils/bidding';
import type { User } from '../../src/types/auth';
import type { AuctionRegistration } from '../../src/types/access';
const user: User = {
  id: 'u1',
  name: 'Alex',
  email: 'a@example.com',
  status: 'active',
  roles: ['bidder'],
};
const terms = { version: 'v1', text: 'Terms' };
const approved: AuctionRegistration = {
  id: 'r1',
  userId: 'u1',
  bidderName: 'Alex',
  bidderEmail: user.email,
  termsVersion: 'v1',
  acceptedAt: '2026-12-14T10:00:00Z',
  status: 'approved',
};
describe('access decisions', () => {
  it('uses explicit roles and rejects disabled accounts', () => {
    expect(hasRole(user, ['bidder'])).toBe(true);
    expect(hasRole(user, ['admin'])).toBe(false);
    expect(hasRole({ ...user, roles: ['admin'] }, ['cataloguer'])).toBe(false);
    expect(hasRole({ ...user, status: 'disabled' }, ['bidder'])).toBe(false);
    expect(hasRole(null, ['bidder'])).toBe(false);
  });
  it('requires the current bidder, approval and current accepted terms', () => {
    expect(canBid(user, approved, terms)).toBe(true);
    expect(canBid(null, approved, terms)).toBe(false);
    expect(canBid({ ...user, roles: ['cataloguer'] }, approved, terms)).toBe(
      false,
    );
    expect(canBid(user, null, terms)).toBe(false);
    expect(canBid(user, { ...approved, userId: 'other' }, terms)).toBe(false);
    expect(canBid(user, { ...approved, status: 'pending' }, terms)).toBe(false);
    expect(canBid(user, approved, { ...terms, version: 'v2' })).toBe(false);
  });
  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/bad path',
    '/login',
    '/register?returnTo=/account',
    '',
  ])('rejects unsafe or looping return path %j', (path) => {
    expect(safeReturnTo(path)).toBe('/');
  });
  it('preserves local query and anchor and handles absent targets', () => {
    expect(safeReturnTo('/account?tab=profile#name')).toBe(
      '/account?tab=profile#name',
    );
    expect(safeReturnTo(null)).toBe('/');
  });
  it.each(['', '0', '-1', '99', '100.001', 'Infinity', 'NaN'])(
    'rejects invalid bid %j',
    (value) => {
      expect(amountError(value, 100)).toBeTypeOf('string');
    },
  );
  it('accepts valid currency boundaries', () => {
    expect(amountError('100', 100)).toBeUndefined();
    expect(amountError('100.01', 100)).toBeUndefined();
  });
});
