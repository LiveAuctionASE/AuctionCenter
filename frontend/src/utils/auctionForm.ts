import type { Auction } from '../types/auction';
import type { AuctionInput } from '../types/access';
import { textValue } from './form';
import { resolveLocalTime } from './localTime';
type Saved = Pick<Auction, 'startsAt' | 'endsAt'>;
function resolveTime(
  data: FormData,
  name: 'startsAt' | 'endsAt',
  saved?: string,
) {
  const label = name === 'startsAt' ? 'start' : 'end';
  return resolveLocalTime(
    textValue(data, name),
    `Enter a valid ${label} time.`,
    saved,
  );
}
export function localTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export function auctionManagementPath(id: string) {
  return `/management/auctions/${encodeURIComponent(id)}`;
}
// Call only after auctionErrors found no problems.
export function auctionInput(data: FormData, saved?: Saved): AuctionInput {
  const startsAt = resolveTime(data, 'startsAt', saved?.startsAt);
  const endsAt = resolveTime(data, 'endsAt', saved?.endsAt);
  if ('error' in startsAt || 'error' in endsAt)
    throw new Error('Auction times must be valid before saving.');
  return {
    title: textValue(data, 'title'),
    description: textValue(data, 'description'),
    startsAt: startsAt.iso,
    endsAt: endsAt.iso,
  };
}
export function auctionErrors(data: FormData, saved?: Saved) {
  const startsAt = resolveTime(data, 'startsAt', saved?.startsAt);
  const endsAt = resolveTime(data, 'endsAt', saved?.endsAt);
  let endsAtError: string | undefined;
  if ('error' in endsAt) endsAtError = endsAt.error;
  else if ('time' in startsAt && endsAt.time <= startsAt.time)
    endsAtError = 'The end time must be after the start time.';
  return {
    title: textValue(data, 'title') ? undefined : 'Enter a title.',
    description: textValue(data, 'description')
      ? undefined
      : 'Enter a description.',
    startsAt: 'error' in startsAt ? startsAt.error : undefined,
    endsAt: endsAtError,
  };
}
