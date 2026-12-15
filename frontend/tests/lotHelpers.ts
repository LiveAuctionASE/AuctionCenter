import type { Locator, Page } from '@playwright/test';
import { corsHeaders } from './fixtures';
import {
  makeUser,
  managedAuction,
  sessionReply,
  type ApiRequest,
} from './apiMock';
import type {
  CatalogueLot,
  LotPhoto,
  ManagedAuction,
} from '../src/types/access';

// A valid 1×1 PNG, so the browser can show and resize uploaded photos.
export const pngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
export const pngFile = (name: string) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(pngBase64, 'base64'),
});

// Answers photo uploads with ids photo-1, photo-2… in upload order. Register it
// after mockApi so it handles the upload first.
export async function mockPhotoUploads(
  page: Page,
  {
    failNames = [],
    uploaded = [],
  }: { failNames?: string[]; uploaded?: LotPhoto[] } = {},
) {
  const received: string[] = [];
  await page.route('**/api/catalogue/photos', async (route) => {
    const request = route.request();
    if (request.method() !== 'POST') return route.fallback();
    const name = /filename="([^"]+)"/.exec(request.postData() ?? '')?.[1];
    received.push(name ?? '');
    if (name && failNames.includes(name))
      return route.fulfill({ status: 500, headers: corsHeaders, json: {} });
    const photo = {
      id: `photo-${uploaded.length + 1}`,
      url: `data:image/png;base64,${pngBase64}`,
    };
    uploaded.push(photo);
    await route.fulfill({ status: 201, headers: corsHeaders, json: photo });
  });
  return { uploaded, received };
}

// A cataloguer's backend that keeps saved lots, turning photo ids into photos.
export function catalogueApi(
  uploaded: LotPhoto[],
  initial: CatalogueLot[] = [],
  auctions: ManagedAuction[] = [managedAuction],
) {
  let lots = [...initial];
  return ({ path, method, body }: ApiRequest) => {
    if (path === '/auth/session') return sessionReply(makeUser(['cataloguer']));
    if (path === '/catalogue/auctions') return { json: auctions };
    if (path === '/catalogue/lots' && method === 'GET') return { json: lots };
    if (!path.startsWith('/catalogue/lots')) return undefined;
    const id =
      method === 'POST' ? `lot-${lots.length + 1}` : path.split('/').pop();
    const known = [...uploaded, ...lots.flatMap((lot) => lot.photos)];
    const { photoIds, ...details } = body;
    const photos = (photoIds as string[]).map((photoId) =>
      known.find((photo) => photo.id === photoId)!,
    );
    const lot = { ...details, id, photos } as CatalogueLot;
    lots = [...lots.filter((item) => item.id !== id), lot];
    return { status: method === 'POST' ? 201 : 200, json: lot };
  };
}

export const draftLot: CatalogueLot = {
  id: 'lot-1',
  auctionId: 'a1',
  lotNumber: 1,
  title: 'Prepared watch',
  description: 'A carefully catalogued watch.',
  conditionReport: 'Small scratch on the case.',
  startingPrice: 100,
  estimateLow: 150,
  estimateHigh: 250,
  reservePrice: null,
  closesAt: '2027-01-15T18:00:00Z',
  status: 'draft',
  photos: [],
  mainPhotoId: null,
};

const labels = {
  lotNumber: 'Lot number',
  title: 'Title',
  description: 'Description',
  conditionReport: 'Condition report',
  startingPrice: 'Starting price (€)',
  estimateLow: 'Lower estimate (€)',
  estimateHigh: 'Upper estimate (€)',
  reservePrice: 'Reserve price (€, optional)',
  closesAt: 'Closes at (your local time)',
};
const defaults: Record<keyof typeof labels, string> = {
  lotNumber: '1',
  title: 'Prepared watch',
  description: 'A carefully catalogued watch.',
  conditionReport: 'Small scratch on the case.',
  startingPrice: '100',
  estimateLow: '150',
  estimateHigh: '250',
  reservePrice: '',
  closesAt: '2027-01-15T19:00',
};
export async function fillLot(
  form: Locator,
  values: Partial<Record<keyof typeof labels, string>> = {},
) {
  await form.getByLabel('Auction', { exact: true }).selectOption('a1');
  for (const [key, label] of Object.entries(labels) as [
    keyof typeof labels,
    string,
  ][])
    await form
      .getByLabel(label, { exact: true })
      .fill(values[key] ?? defaults[key]);
}
