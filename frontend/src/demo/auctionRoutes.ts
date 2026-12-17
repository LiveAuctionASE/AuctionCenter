import { amountError } from '../utils/bidding';
import { maxPhotosPerLot } from '../utils/lotPhotos';
import type { LotInput, RegistrationStatus } from '../types/access';
import { auctionFor, auctionList, check, requireUser, value } from './http';
import { attachPhotos, publicLot, uploadPhoto } from './lotPhotos';
import { findLots } from './catalogSearch';
import {
  filterErrors,
  hasFilterErrors,
  isCatalogSort,
  readFilters,
} from '../utils/catalogSearch';
import type { DemoContext, DemoRoute } from './types';
function registrationFor(ctx: DemoContext, auctionId: string, userId: string) {
  return ctx.state.registrations.find(
    (item) => item.auctionId === auctionId && item.userId === userId,
  );
}
function termsFor(ctx: DemoContext, auctionId: string) {
  const terms = ctx.state.terms[auctionId];
  check(terms, 404, 'NOT_FOUND');
  return terms;
}
function register(ctx: DemoContext, auctionId: string) {
  const user = requireUser(ctx, ['bidder']);
  auctionFor(ctx, auctionId, true);
  const terms = termsFor(ctx, auctionId);
  check(
    ctx.body.accepted === true && value(ctx, 'termsVersion') === terms.version,
    409,
    'TERMS_CHANGED',
  );
  const current = registrationFor(ctx, auctionId, user.id);
  check(
    !current || current.termsVersion !== terms.version,
    409,
    'ALREADY_REGISTERED',
  );
  const registration = {
    id: current?.id ?? crypto.randomUUID(),
    auctionId,
    userId: user.id,
    bidderName: user.name,
    bidderEmail: user.email,
    termsVersion: terms.version,
    acceptedAt: new Date(ctx.now).toISOString(),
    status: 'pending' as const,
  };
  if (current) Object.assign(current, registration, { reason: '' });
  else ctx.state.registrations.push(registration);
  return registration;
}
// Only published lots of published auctions, built from public fields first,
// so drafts and reserve prices can never be found.
function searchPublicLots(ctx: DemoContext) {
  const filters = readFilters((name) => ctx.query[name]?.toString());
  check(
    isCatalogSort(ctx.query.sort ?? filters.sort) &&
      !hasFilterErrors(filterErrors(filters)),
  );
  const published = new Set(
    ctx.state.auctions
      .filter((auction) => auction.status === 'published')
      .map((auction) => auction.id),
  );
  const visible = ctx.state.lots.filter(
    (lot) => lot.status === 'published' && published.has(lot.auctionId),
  );
  return findLots(visible.map(publicLot), filters);
}
function bid(ctx: DemoContext, lotId: string) {
  const user = requireUser(ctx, ['bidder']);
  const lot = ctx.state.lots.find(
    (item) => item.id === lotId && item.status === 'published',
  );
  check(lot, 404, 'NOT_FOUND');
  const auction = auctionFor(ctx, lot.auctionId, true);
  const registration = registrationFor(ctx, auction.id, user.id);
  check(
    registration?.status === 'approved' &&
      registration.termsVersion === termsFor(ctx, auction.id).version,
    403,
    'APPROVAL_REQUIRED',
  );
  check(
    Date.parse(auction.startsAt) <= ctx.now &&
      Date.parse(auction.endsAt) > ctx.now &&
      Date.parse(lot.closesAt) > ctx.now,
    409,
    'BIDDING_CLOSED',
  );
  const previous = ctx.state.bids
    .filter((item) => item.lotId === lotId)
    .reduce((max, item) => Math.max(max, item.amount), 0);
  const minimum = previous
    ? Math.round((previous + 0.01) * 100) / 100
    : lot.startingPrice;
  check(!amountError(value(ctx, 'amount'), minimum), 409, 'BID_TOO_LOW');
  const receipt = {
    id: crypto.randomUUID(),
    lotId,
    userId: user.id,
    amount: Number(ctx.body.amount),
  };
  ctx.state.bids.push(receipt);
  return { id: receipt.id, amount: receipt.amount };
}
function createDispute(ctx: DemoContext, auctionId: string) {
  const user = requireUser(ctx, ['bidder']);
  auctionFor(ctx, auctionId, true);
  check(registrationFor(ctx, auctionId, user.id), 403, 'REGISTRATION_REQUIRED');
  check(value(ctx, 'message'));
  const dispute = {
    id: crypto.randomUUID(),
    auctionId,
    userId: user.id,
    bidderName: user.name,
    message: value(ctx, 'message'),
    status: 'open' as const,
  };
  ctx.state.disputes.push(dispute);
  return dispute;
}
function review(ctx: DemoContext, auctionId: string, registrationId: string) {
  requireUser(ctx, ['auction-manager']);
  auctionFor(ctx, auctionId);
  const registration = ctx.state.registrations.find(
    (item) => item.id === registrationId && item.auctionId === auctionId,
  );
  check(registration, 404, 'NOT_FOUND');
  const status = value(ctx, 'status');
  check(['approved', 'rejected', 'revoked'].includes(status));
  if (status === 'approved')
    check(
      registration.termsVersion === termsFor(ctx, auctionId).version,
      409,
      'TERMS_CHANGED',
    );
  else check(value(ctx, 'reason'));
  registration.status = status as RegistrationStatus;
  registration.reason = value(ctx, 'reason');
  return registration;
}
function resolve(ctx: DemoContext, auctionId: string, disputeId: string) {
  requireUser(ctx, ['auction-manager']);
  auctionFor(ctx, auctionId);
  const dispute = ctx.state.disputes.find(
    (item) => item.id === disputeId && item.auctionId === auctionId,
  );
  check(dispute, 404, 'NOT_FOUND');
  check(dispute.status === 'open', 409, 'ALREADY_RESOLVED');
  check(
    ['resolved', 'dismissed'].includes(value(ctx, 'status')) &&
      value(ctx, 'resolution'),
  );
  dispute.status =
    value(ctx, 'status') === 'dismissed' ? 'dismissed' : 'resolved';
  dispute.resolution = value(ctx, 'resolution');
  return dispute;
}
function saveTerms(ctx: DemoContext, auctionId: string) {
  requireUser(ctx, ['auction-manager']);
  check(
    auctionFor(ctx, auctionId).status === 'draft',
    409,
    'ALREADY_PUBLISHED',
  );
  check(value(ctx, 'text'));
  const terms = { version: crypto.randomUUID(), text: value(ctx, 'text') };
  ctx.state.terms[auctionId] = terms;
  return terms;
}
function saveAuction(ctx: DemoContext, auctionId?: string) {
  requireUser(ctx, ['auction-manager']);
  const existing = auctionId ? auctionFor(ctx, auctionId) : undefined;
  if (existing) check(existing.status === 'draft', 409, 'ALREADY_PUBLISHED');
  const startsAt = Date.parse(value(ctx, 'startsAt'));
  const endsAt = Date.parse(value(ctx, 'endsAt'));
  check(
    value(ctx, 'title') &&
      value(ctx, 'description') &&
      Number.isFinite(startsAt) &&
      Number.isFinite(endsAt) &&
      endsAt > startsAt,
  );
  const details = {
    title: value(ctx, 'title'),
    description: value(ctx, 'description'),
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(endsAt).toISOString(),
  };
  const id = existing?.id ?? crypto.randomUUID();
  if (existing) Object.assign(existing, details);
  else
    ctx.state.auctions.push({ ...details, id, status: 'draft', lotCount: 0 });
  return auctionList(ctx).find((auction) => auction.id === id);
}
function publish(ctx: DemoContext, auctionId: string) {
  requireUser(ctx, ['auction-manager']);
  const auction = auctionFor(ctx, auctionId);
  check(auction.status === 'draft', 409, 'ALREADY_PUBLISHED');
  termsFor(ctx, auctionId);
  const lots = ctx.state.lots.filter((lot) => lot.auctionId === auctionId);
  check(
    lots.length && lots.every((lot) => lot.status === 'ready'),
    409,
    'LOTS_NOT_READY',
  );
  lots.forEach((lot) => {
    lot.status = 'published';
  });
  auction.status = 'published';
  return auction;
}
function saveLot(ctx: DemoContext, lotId?: string) {
  requireUser(ctx, ['cataloguer']);
  const auction = auctionFor(ctx, value(ctx, 'auctionId'));
  check(auction.status === 'draft', 409, 'ALREADY_PUBLISHED');
  const existing = lotId
    ? ctx.state.lots.find((lot) => lot.id === lotId)
    : undefined;
  if (lotId)
    check(existing && existing.status !== 'published', 409, 'LOT_NOT_EDITABLE');
  const { photoIds, ...details } = lotDetails(ctx);
  check(
    !ctx.state.lots.some(
      (lot) =>
        lot.id !== lotId &&
        lot.auctionId === auction.id &&
        lot.lotNumber === details.lotNumber,
    ),
    409,
    'LOT_NUMBER_TAKEN',
  );
  check(
    Date.parse(details.closesAt) >= Date.parse(auction.startsAt) &&
      Date.parse(details.closesAt) <= Date.parse(auction.endsAt),
    422,
    'CLOSING_TIME_OUTSIDE_AUCTION',
  );
  check(details.status === 'draft' || photoIds.length, 422, 'PHOTO_REQUIRED');
  const lot = {
    ...details,
    id: lotId ?? crypto.randomUUID(),
    photos: attachPhotos(ctx, existing?.photos ?? [], photoIds),
    mainPhotoId: details.mainPhotoId ?? photoIds[0] ?? null,
  };
  if (existing) Object.assign(existing, lot);
  else ctx.state.lots.push(lot);
  return lot;
}
function lotMoney(ctx: DemoContext) {
  const [starting, low, high, reserve] = [
    'startingPrice',
    'estimateLow',
    'estimateHigh',
    'reservePrice',
  ].map((key) => value(ctx, key));
  check(
    [starting, low, high].every((amount) => !amountError(amount, 0.01)) &&
      Number(low) <= Number(high),
  );
  check(
    !reserve ||
      (!amountError(reserve, 0.01) && Number(reserve) >= Number(starting)),
  );
  return {
    startingPrice: Number(starting),
    estimateLow: Number(low),
    estimateHigh: Number(high),
    reservePrice: reserve ? Number(reserve) : null,
  };
}
function lotPhotoIds(ctx: DemoContext) {
  const ids: unknown = ctx.body.photoIds;
  check(
    Array.isArray(ids) &&
      ids.length <= maxPhotosPerLot &&
      ids.every((id) => typeof id === 'string'),
  );
  const main = ctx.body.mainPhotoId ?? null;
  check(main === null || (typeof main === 'string' && ids.includes(main)));
  return { photoIds: ids as string[], mainPhotoId: main };
}
function lotDetails(ctx: DemoContext): LotInput {
  const lotNumber = Number(ctx.body.lotNumber);
  check(Number.isSafeInteger(lotNumber) && lotNumber > 0);
  check(
    value(ctx, 'title') &&
      value(ctx, 'description') &&
      value(ctx, 'conditionReport'),
  );
  check(
    Number.isFinite(Date.parse(value(ctx, 'closesAt'))) &&
      ['draft', 'ready'].includes(value(ctx, 'status')),
  );
  return {
    auctionId: value(ctx, 'auctionId'),
    lotNumber,
    title: value(ctx, 'title'),
    description: value(ctx, 'description'),
    conditionReport: value(ctx, 'conditionReport'),
    ...lotMoney(ctx),
    closesAt: value(ctx, 'closesAt'),
    status: value(ctx, 'status') === 'ready' ? 'ready' : 'draft',
    ...lotPhotoIds(ctx),
  };
}
export const auctionRoutes: DemoRoute[] = [
  {
    method: 'get',
    path: /^\/auctions$/,
    handle: (ctx) =>
      auctionList(ctx).filter((auction) => auction.status === 'published'),
  },
  {
    method: 'get',
    path: /^\/auctions\/([^/]+)$/,
    handle: (ctx, m) => auctionFor(ctx, m[1], true),
  },
  {
    method: 'get',
    path: /^\/auctions\/([^/]+)\/lots$/,
    handle: (ctx, m) => {
      auctionFor(ctx, m[1], true);
      return ctx.state.lots
        .filter((lot) => lot.auctionId === m[1] && lot.status === 'published')
        .map(publicLot);
    },
  },
  {
    method: 'get',
    path: /^\/lots$/,
    handle: searchPublicLots,
  },
  {
    method: 'get',
    path: /^\/lots\/([^/]+)$/,
    handle: (ctx, m) => {
      const lot = ctx.state.lots.find(
        (item) => item.id === m[1] && item.status === 'published',
      );
      check(lot, 404, 'NOT_FOUND');
      auctionFor(ctx, lot.auctionId, true);
      return publicLot(lot);
    },
  },
  {
    method: 'get',
    path: /^\/auctions\/([^/]+)\/terms$/,
    handle: (ctx, m) => {
      auctionFor(ctx, m[1], true);
      return termsFor(ctx, m[1]);
    },
  },
  {
    method: 'get',
    path: /^\/auctions\/([^/]+)\/registration$/,
    handle: (ctx, m) => {
      const user = requireUser(ctx, ['bidder']);
      auctionFor(ctx, m[1], true);
      return registrationFor(ctx, m[1], user.id) ?? null;
    },
  },
  {
    method: 'post',
    path: /^\/auctions\/([^/]+)\/registration$/,
    handle: (ctx, m) => register(ctx, m[1]),
  },
  {
    method: 'post',
    path: /^\/lots\/([^/]+)\/bids$/,
    handle: (ctx, m) => bid(ctx, m[1]),
  },
  {
    method: 'get',
    path: /^\/auctions\/([^/]+)\/disputes\/mine$/,
    handle: (ctx, m) => {
      const user = requireUser(ctx, ['bidder']);
      return ctx.state.disputes.filter(
        (item) => item.auctionId === m[1] && item.userId === user.id,
      );
    },
  },
  {
    method: 'post',
    path: /^\/auctions\/([^/]+)\/disputes$/,
    handle: (ctx, m) => createDispute(ctx, m[1]),
  },
  {
    method: 'get',
    path: /^\/management\/auctions$/,
    handle: (ctx) => {
      requireUser(ctx, ['auction-manager']);
      return auctionList(ctx);
    },
  },
  {
    method: 'post',
    path: /^\/management\/auctions$/,
    handle: (ctx) => saveAuction(ctx),
  },
  {
    method: 'patch',
    path: /^\/management\/auctions\/([^/]+)$/,
    handle: (ctx, m) => saveAuction(ctx, m[1]),
  },
  {
    method: 'get',
    path: /^\/management\/auctions\/([^/]+)\/terms$/,
    handle: (ctx, m) => {
      requireUser(ctx, ['auction-manager']);
      auctionFor(ctx, m[1]);
      return ctx.state.terms[m[1]] ?? null;
    },
  },
  {
    method: 'put',
    path: /^\/management\/auctions\/([^/]+)\/terms$/,
    handle: (ctx, m) => saveTerms(ctx, m[1]),
  },
  {
    method: 'post',
    path: /^\/management\/auctions\/([^/]+)\/publish$/,
    handle: (ctx, m) => publish(ctx, m[1]),
  },
  {
    method: 'get',
    path: /^\/management\/auctions\/([^/]+)\/registrations$/,
    handle: (ctx, m) => {
      requireUser(ctx, ['auction-manager']);
      auctionFor(ctx, m[1]);
      return ctx.state.registrations.filter((item) => item.auctionId === m[1]);
    },
  },
  {
    method: 'patch',
    path: /^\/management\/auctions\/([^/]+)\/registrations\/([^/]+)$/,
    handle: (ctx, m) => review(ctx, m[1], m[2]),
  },
  {
    method: 'get',
    path: /^\/management\/auctions\/([^/]+)\/disputes$/,
    handle: (ctx, m) => {
      requireUser(ctx, ['auction-manager']);
      auctionFor(ctx, m[1]);
      return ctx.state.disputes.filter((item) => item.auctionId === m[1]);
    },
  },
  {
    method: 'patch',
    path: /^\/management\/auctions\/([^/]+)\/disputes\/([^/]+)$/,
    handle: (ctx, m) => resolve(ctx, m[1], m[2]),
  },
  {
    method: 'get',
    path: /^\/catalogue\/auctions$/,
    handle: (ctx) => {
      requireUser(ctx, ['cataloguer']);
      return auctionList(ctx).filter((auction) => auction.status === 'draft');
    },
  },
  {
    method: 'get',
    path: /^\/catalogue\/lots$/,
    handle: (ctx) => {
      requireUser(ctx, ['cataloguer']);
      return ctx.state.lots;
    },
  },
  {
    method: 'post',
    path: /^\/catalogue\/photos$/,
    handle: (ctx) => uploadPhoto(ctx),
  },
  {
    method: 'post',
    path: /^\/catalogue\/lots$/,
    handle: (ctx) => saveLot(ctx),
  },
  {
    method: 'patch',
    path: /^\/catalogue\/lots\/([^/]+)$/,
    handle: (ctx, m) => saveLot(ctx, m[1]),
  },
];
