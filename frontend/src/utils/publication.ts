import { isAxiosError } from 'axios';
import type { PublicationProblem } from '../types/access';

const fieldNames: Record<string, string> = {
  title: 'title',
  description: 'description',
  startsAt: 'start time',
  endsAt: 'end time',
  conditionReport: 'condition report',
  photos: 'photo',
  startingPrice: 'starting price',
  estimateLow: 'lower estimate',
  estimateHigh: 'upper estimate',
  closesAt: 'closing time',
};
const messages: Record<string, (lot: string, field: string) => string> = {
  TERMS_MISSING: () => 'Add the auction terms.',
  AUCTION_INFO_MISSING: (_, field) => `Add the auction ${field}.`,
  AUCTION_ENDED: () =>
    'The auction end time has passed. Edit the auction details to change its times.',
  NO_LOTS: () => 'Add at least one lot to this auction.',
  LOT_NOT_READY: (lot) => `${lot} is not marked ready.`,
  LOT_INFO_MISSING: (lot, field) => `${lot} has no ${field}.`,
  LOT_CLOSING_TIME_OUTSIDE_AUCTION: (lot) =>
    `${lot} closes outside the auction times. Save a closing schedule that fits the auction.`,
  SCHEDULE_OUTDATED: () =>
    'Lots changed after the closing schedule was saved. Check the preview and save the schedule again.',
};

// A sentence for one problem the backend found before publication.
export function problemMessage(problem: PublicationProblem) {
  // A lot whose title is missing is named by its number only.
  const title = (problem.lot?.title ?? '').trim();
  const lot = problem.lot
    ? `Lot ${problem.lot.lotNumber}${title ? ` (${title})` : ''}`
    : 'A lot';
  const field =
    fieldNames[problem.field ?? ''] ?? problem.field ?? 'required information';
  const message = messages[problem.code];
  if (message) return message(lot, field);
  return problem.message ?? `Another requirement is not met (${problem.code}).`;
}

// The problems sent with a refused publication (409 PUBLICATION_BLOCKED).
export function blockedProblems(error: unknown) {
  if (!isAxiosError(error)) return undefined;
  const problems: unknown = error.response?.data?.problems;
  if (!Array.isArray(problems)) return undefined;
  return problems.filter(
    (problem): problem is PublicationProblem =>
      typeof problem?.code === 'string',
  );
}
