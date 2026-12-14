import { textValue } from './form';
import { amountError } from './bidding';
import type { LotInput } from '../types/access';
export function lotInput(data: FormData): LotInput {
  return {
    auctionId: textValue(data, 'auctionId'),
    lotNumber: Number(data.get('lotNumber')),
    title: textValue(data, 'title'),
    description: textValue(data, 'description'),
    startingPrice: Number(data.get('startingPrice')),
    closesAt: new Date(textValue(data, 'closesAt')).toISOString(),
    status: textValue(data, 'status') === 'ready' ? 'ready' : 'draft',
  };
}
export function lotErrors(data: FormData) {
  const number = Number(data.get('lotNumber'));
  return {
    auctionId: textValue(data, 'auctionId') ? undefined : 'Select an auction.',
    lotNumber:
      Number.isSafeInteger(number) && number > 0
        ? undefined
        : 'Enter a positive whole lot number.',
    title: textValue(data, 'title') ? undefined : 'Enter a title.',
    description: textValue(data, 'description')
      ? undefined
      : 'Enter a description.',
    startingPrice: amountError(textValue(data, 'startingPrice'), 0.01),
    closesAt: Number.isFinite(Date.parse(textValue(data, 'closesAt')))
      ? undefined
      : 'Enter a valid closing time.',
  };
}
export function localDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
