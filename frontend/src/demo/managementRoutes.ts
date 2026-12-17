import type {
  CatalogueLot,
  ClosingSchedule,
  ManagedAuction,
  PublicationProblem,
} from '../types/access';
import { auctionFor, auctionList, check, DemoError, requireUser } from './http';
import type { DemoContext, DemoRoute } from './types';
// Staggered closing and publication checks, as the backend should do them.
const minute = 60_000;

function lotsOf(ctx: DemoContext, auctionId: string) {
  return ctx.state.lots
    .filter((lot) => lot.auctionId === auctionId)
    .sort((a, b) => a.lotNumber - b.lotNumber);
}
function scheduledTimes(schedule: ClosingSchedule, count: number) {
  const first = Date.parse(schedule.firstClosesAt);
  return Array.from(
    { length: count },
    (_, index) => first + index * schedule.intervalMinutes * minute,
  );
}
function draftFor(ctx: DemoContext, auctionId: string) {
  requireUser(ctx, ['auction-manager']);
  const auction = auctionFor(ctx, auctionId);
  check(auction.status === 'draft', 409, 'ALREADY_PUBLISHED');
  return auction;
}
function managed(ctx: DemoContext, auctionId: string) {
  return auctionList(ctx).find((auction) => auction.id === auctionId);
}
const within = (auction: ManagedAuction, time: number) =>
  time >= Date.parse(auction.startsAt) && time <= Date.parse(auction.endsAt);

// Sets every lot's closing time, lowest lot number first.
function saveSchedule(ctx: DemoContext, auctionId: string) {
  const auction = draftFor(ctx, auctionId);
  const first = Date.parse(String(ctx.body.firstClosesAt ?? ''));
  const interval = ctx.body.intervalMinutes;
  check(
    Number.isFinite(first) &&
      typeof interval === 'number' &&
      Number.isSafeInteger(interval) &&
      interval >= 1,
  );
  const schedule = {
    firstClosesAt: new Date(first).toISOString(),
    intervalMinutes: interval,
  };
  const lots = lotsOf(ctx, auctionId);
  const times = scheduledTimes(schedule, Math.max(lots.length, 1));
  check(
    times.every((time) => within(auction, time)),
    422,
    'CLOSING_TIME_OUTSIDE_AUCTION',
  );
  lots.forEach((lot, index) => {
    lot.closesAt = new Date(times[index]).toISOString();
  });
  auction.closingSchedule = schedule;
  return managed(ctx, auctionId);
}

function lotProblems(lot: CatalogueLot, auction: ManagedAuction) {
  const ref = { id: lot.id, lotNumber: lot.lotNumber, title: lot.title };
  const problems: PublicationProblem[] = [];
  if (lot.status !== 'ready')
    problems.push({ code: 'LOT_NOT_READY', lot: ref });
  if (!lot.conditionReport.trim())
    problems.push({
      code: 'LOT_INFO_MISSING',
      field: 'conditionReport',
      lot: ref,
    });
  if (lot.photos.length === 0)
    problems.push({ code: 'LOT_INFO_MISSING', field: 'photos', lot: ref });
  if (!within(auction, Date.parse(lot.closesAt)))
    problems.push({ code: 'LOT_CLOSING_TIME_OUTSIDE_AUCTION', lot: ref });
  return problems;
}
function publicationProblems(ctx: DemoContext, auction: ManagedAuction) {
  const lots = lotsOf(ctx, auction.id);
  const problems: PublicationProblem[] = [];
  if (!ctx.state.terms[auction.id]) problems.push({ code: 'TERMS_MISSING' });
  for (const field of ['title', 'description'] as const)
    if (!auction[field].trim())
      problems.push({ code: 'AUCTION_INFO_MISSING', field });
  if (Date.parse(auction.endsAt) <= ctx.now)
    problems.push({ code: 'AUCTION_ENDED' });
  if (lots.length === 0) problems.push({ code: 'NO_LOTS' });
  problems.push(...lots.flatMap((lot) => lotProblems(lot, auction)));
  const schedule = auction.closingSchedule;
  if (schedule) {
    const times = scheduledTimes(schedule, lots.length);
    if (lots.some((lot, index) => Date.parse(lot.closesAt) !== times[index]))
      problems.push({ code: 'SCHEDULE_OUTDATED' });
  }
  return problems;
}
// Publishes the auction and its lots together, only when nothing is missing.
function publish(ctx: DemoContext, auctionId: string) {
  const auction = draftFor(ctx, auctionId);
  const problems = publicationProblems(ctx, auction);
  if (problems.length)
    throw new DemoError(409, 'PUBLICATION_BLOCKED', { problems });
  lotsOf(ctx, auctionId).forEach((lot) => {
    lot.status = 'published';
  });
  auction.status = 'published';
  return managed(ctx, auctionId);
}

export const managementRoutes: DemoRoute[] = [
  {
    method: 'get',
    path: /^\/management\/auctions\/([^/]+)\/lots$/,
    handle: (ctx, m) => {
      requireUser(ctx, ['auction-manager']);
      auctionFor(ctx, m[1]);
      return lotsOf(ctx, m[1]).map(
        ({ id, lotNumber, title, status, closesAt }) => ({
          id,
          lotNumber,
          title,
          status,
          closesAt,
        }),
      );
    },
  },
  {
    method: 'put',
    path: /^\/management\/auctions\/([^/]+)\/closing-schedule$/,
    handle: (ctx, m) => saveSchedule(ctx, m[1]),
  },
  {
    method: 'get',
    path: /^\/management\/auctions\/([^/]+)\/publication-check$/,
    handle: (ctx, m) => {
      const problems = publicationProblems(ctx, draftFor(ctx, m[1]));
      return { ready: problems.length === 0, problems };
    },
  },
  {
    method: 'post',
    path: /^\/management\/auctions\/([^/]+)\/publish$/,
    handle: (ctx, m) => publish(ctx, m[1]),
  },
];
