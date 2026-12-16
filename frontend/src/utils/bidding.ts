import type { AuctionRegistration, AuctionTerms } from '../types/access';
import type { User } from '../types/auth';
import { hasRole } from './access';
export function canBid(
  user: User | null,
  registration: AuctionRegistration | null | undefined,
  terms: AuctionTerms,
) {
  return (
    hasRole(user, ['bidder']) &&
    registration?.userId === user?.id &&
    registration?.status === 'approved' &&
    registration.termsVersion === terms.version
  );
}
export function amountError(value: string, minimum: number) {
  const amount = Number(value);
  return value.trim() &&
    Number.isFinite(amount) &&
    amount >= minimum &&
    amount > 0 &&
    Number.isSafeInteger(Math.round(amount * 100)) &&
    Math.abs(amount * 100 - Math.round(amount * 100)) < 0.00001
    ? undefined
    : `Enter an amount of at least €${minimum.toFixed(2)} with at most two decimal places.`;
}
