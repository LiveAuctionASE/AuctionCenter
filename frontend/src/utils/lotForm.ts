import { textValue } from './form';
import { amountError } from './bidding';
import { formatDateTime } from './format';
import type { CatalogueLot, LotInput, ManagedAuction } from '../types/access';
// What the editor knows besides the form fields: other lots, auction schedules and photos.
export type LotContext = {
  lotId?: string;
  auctions?: ManagedAuction[];
  lots?: CatalogueLot[];
  photoIds?: string[];
  mainPhotoId?: string | null;
  uploading?: boolean;
};
function required(data: FormData, name: string, message: string) {
  return textValue(data, name) ? undefined : message;
}
function lotNumberError(data: FormData, context: LotContext) {
  const number = Number(data.get('lotNumber'));
  if (!Number.isSafeInteger(number) || number <= 0)
    return 'Enter a positive whole lot number.';
  const auctionId = textValue(data, 'auctionId');
  const taken = context.lots?.some(
    (lot) =>
      lot.id !== context.lotId &&
      lot.auctionId === auctionId &&
      lot.lotNumber === number,
  );
  return taken ? `Lot ${number} is already used in this auction.` : undefined;
}
function estimateLowError(low: string, high: string) {
  const error = amountError(low, 0.01);
  if (error || amountError(high, 0.01)) return error;
  return Number(low) > Number(high)
    ? 'The lower estimate cannot be higher than the upper estimate.'
    : undefined;
}
function reserveError(reserve: string, startingPrice: string) {
  if (!reserve) return undefined;
  const error = amountError(reserve, 0.01);
  if (error || amountError(startingPrice, 0.01)) return error;
  return Number(reserve) < Number(startingPrice)
    ? 'The reserve cannot be lower than the starting price.'
    : undefined;
}
function closingError(data: FormData, context: LotContext) {
  const closesAt = Date.parse(textValue(data, 'closesAt'));
  if (!Number.isFinite(closesAt)) return 'Enter a valid closing time.';
  const auction = context.auctions?.find(
    (item) => item.id === textValue(data, 'auctionId'),
  );
  if (
    !auction ||
    (closesAt >= Date.parse(auction.startsAt) &&
      closesAt <= Date.parse(auction.endsAt))
  )
    return undefined;
  return `Choose a closing time between ${formatDateTime(auction.startsAt)} and ${formatDateTime(auction.endsAt)}.`;
}
function photosError(data: FormData, context: LotContext) {
  if (context.uploading)
    return 'Wait until the photos have finished uploading.';
  return textValue(data, 'status') === 'ready' && !context.photoIds?.length
    ? 'Add at least one photo before marking the lot ready.'
    : undefined;
}
export function lotInput(data: FormData, context: LotContext = {}): LotInput {
  const reserve = textValue(data, 'reservePrice');
  return {
    auctionId: textValue(data, 'auctionId'),
    lotNumber: Number(data.get('lotNumber')),
    title: textValue(data, 'title'),
    description: textValue(data, 'description'),
    conditionReport: textValue(data, 'conditionReport'),
    startingPrice: Number(textValue(data, 'startingPrice')),
    estimateLow: Number(textValue(data, 'estimateLow')),
    estimateHigh: Number(textValue(data, 'estimateHigh')),
    reservePrice: reserve ? Number(reserve) : null,
    closesAt: new Date(textValue(data, 'closesAt')).toISOString(),
    status: textValue(data, 'status') === 'ready' ? 'ready' : 'draft',
    photoIds: context.photoIds ?? [],
    mainPhotoId: context.mainPhotoId ?? null,
  };
}
// Keys follow the order of the fields, so the first invalid field gets focus.
export function lotErrors(data: FormData, context: LotContext = {}) {
  return {
    auctionId: required(data, 'auctionId', 'Select an auction.'),
    lotNumber: lotNumberError(data, context),
    title: required(data, 'title', 'Enter a title.'),
    description: required(data, 'description', 'Enter a description.'),
    conditionReport: required(
      data,
      'conditionReport',
      'Enter a condition report.',
    ),
    startingPrice: amountError(textValue(data, 'startingPrice'), 0.01),
    estimateLow: estimateLowError(
      textValue(data, 'estimateLow'),
      textValue(data, 'estimateHigh'),
    ),
    estimateHigh: amountError(textValue(data, 'estimateHigh'), 0.01),
    reservePrice: reserveError(
      textValue(data, 'reservePrice'),
      textValue(data, 'startingPrice'),
    ),
    closesAt: closingError(data, context),
    photos: photosError(data, context),
  };
}
export function localDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
