import type { AuctionInput } from '../types/access';
import { textValue } from './form';
// datetime-local values have no offset, so they are read as the user's local time.
function localTime(data: FormData, name: string) {
  return Date.parse(textValue(data, name));
}
export function localTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export function auctionManagementPath(id: string) {
  return `/management/auctions/${encodeURIComponent(id)}`;
}
export function auctionInput(data: FormData): AuctionInput {
  return {
    title: textValue(data, 'title'),
    description: textValue(data, 'description'),
    startsAt: new Date(localTime(data, 'startsAt')).toISOString(),
    endsAt: new Date(localTime(data, 'endsAt')).toISOString(),
  };
}
export function auctionErrors(data: FormData) {
  const startsAt = localTime(data, 'startsAt');
  const endsAt = localTime(data, 'endsAt');
  let endsAtError: string | undefined;
  if (!Number.isFinite(endsAt)) endsAtError = 'Enter a valid end time.';
  else if (endsAt <= startsAt)
    endsAtError = 'The end time must be after the start time.';
  return {
    title: textValue(data, 'title') ? undefined : 'Enter a title.',
    description: textValue(data, 'description')
      ? undefined
      : 'Enter a description.',
    startsAt: Number.isFinite(startsAt)
      ? undefined
      : 'Enter a valid start time.',
    endsAt: endsAtError,
  };
}
