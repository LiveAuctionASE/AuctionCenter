import axios, { type AxiosInstance } from 'axios';
import { beforeEach, expect, it } from 'vitest';
import { createDemoAdapter } from '../../src/demo/adapter';
import { demoStorageKey, sessionKey } from '../../src/demo/store';
import type { DemoState } from '../../src/demo/types';
import type { ManagedAuction, ManagedLot } from '../../src/types/access';
// The demo backend shows the backend team the expected scheduling and
// publication rules, so they are checked through its HTTP adapter.
const hour = 3_600_000;
const start = Date.parse('2027-01-10T12:00:00Z');
let now = start;
let client: AxiosInstance;
beforeEach(async () => {
  now = start;
  localStorage.clear();
  sessionStorage.clear();
  client = axios.create({
    adapter: createDemoAdapter(localStorage, sessionStorage, () => now),
  });
  signIn('auction-manager');
  // The first request creates the demo data.
  await client.get('/auctions');
});
function signIn(role: string) {
  sessionStorage.setItem(
    sessionKey,
    JSON.stringify({ id: `demo-${role}`, version: 1 }),
  );
}
// Changes the stored demo data, as another user's edits would.
function edit(change: (state: DemoState) => void) {
  const state = JSON.parse(localStorage.getItem(demoStorageKey)!) as DemoState;
  change(state);
  localStorage.setItem(demoStorageKey, JSON.stringify(state));
}
const failure = (request: Promise<unknown>) =>
  request.then(
    () => {
      throw new Error('The request should have failed.');
    },
    (error) => ({ status: error.response.status, ...error.response.data }),
  );
async function draft() {
  const auctions = (await client.get<ManagedAuction[]>('/management/auctions'))
    .data;
  return auctions.find((auction) => auction.id === 'a3')!;
}
const check = async () =>
  (await client.get('/management/auctions/a3/publication-check')).data;
const chair = { id: 'l8', lotNumber: 1, title: 'Draft lounge chair' };

it('lists everything that prevents publication and refuses to publish', async () => {
  expect(await check()).toEqual({
    ready: false,
    problems: [
      { code: 'TERMS_MISSING' },
      { code: 'LOT_NOT_READY', lot: chair },
      { code: 'LOT_INFO_MISSING', field: 'photos', lot: chair },
    ],
  });
  expect(
    await failure(client.post('/management/auctions/a3/publish')),
  ).toMatchObject({
    status: 409,
    code: 'PUBLICATION_BLOCKED',
    problems: [{ code: 'TERMS_MISSING' }, {}, {}],
  });
  expect((await draft()).status).toBe('draft');

  edit((state) => {
    state.auctions.find((auction) => auction.id === 'a3')!.endsAt = new Date(
      now - hour,
    ).toISOString();
    state.lots = state.lots.filter((lot) => lot.auctionId !== 'a3');
  });
  expect((await check()).problems).toEqual([
    { code: 'TERMS_MISSING' },
    { code: 'AUCTION_ENDED' },
    { code: 'NO_LOTS' },
  ]);
});

it('publishes the auction and its lots once nothing is missing', async () => {
  await client.put('/management/auctions/a3/terms', { text: 'Terms.' });
  edit((state) => {
    const lot = state.lots.find((item) => item.id === 'l8')!;
    lot.status = 'ready';
    lot.photos = [{ id: 'p1', url: 'data:image/png;base64,' }];
  });
  expect(await check()).toEqual({ ready: true, problems: [] });
  const published = (await client.post('/management/auctions/a3/publish')).data;
  expect(published).toMatchObject({
    status: 'published',
    lifecycle: 'published',
  });
  const lots = (await client.get('/auctions/a3/lots')).data;
  expect(lots.map((lot: { id: string }) => lot.id)).toEqual(['l8']);
  expect(
    await failure(client.post('/management/auctions/a3/publish')),
  ).toMatchObject({ status: 409, code: 'ALREADY_PUBLISHED' });
});

// Terms are saved and the draft lot is ready with a photo, so the auction
// could be published apart from the change made by each test.
async function completeExceptFor(change: (state: DemoState) => void) {
  await client.put('/management/auctions/a3/terms', { text: 'Terms.' });
  edit((state) => {
    const lot = state.lots.find((item) => item.id === 'l8')!;
    lot.status = 'ready';
    lot.photos = [{ id: 'p1', url: 'data:image/png;base64,' }];
    change(state);
  });
}
async function expectRefused(problems: unknown[]) {
  expect(await check()).toEqual({ ready: false, problems });
  expect(
    await failure(client.post('/management/auctions/a3/publish')),
  ).toMatchObject({ status: 409, code: 'PUBLICATION_BLOCKED', problems });
  expect((await draft()).status).toBe('draft');
}

it.each([
  ['title', ''],
  ['description', '  '],
  ['conditionReport', ''],
  ['startingPrice', 0],
  ['estimateLow', 0],
  ['estimateHigh', -10],
  ['closesAt', 'not a time'],
  ['photos', []],
] as const)(
  'a ready lot without its %s cannot be published',
  async (field, value) => {
    await completeExceptFor((state) => {
      Object.assign(
        state.lots.find((item) => item.id === 'l8')!,
        {
          [field]: value,
        },
      );
    });
    const lot = field === 'title' ? { ...chair, title: '' } : chair;
    await expectRefused([{ code: 'LOT_INFO_MISSING', field, lot }]);
  },
);

it('an auction without its title, description or times cannot be published', async () => {
  await completeExceptFor((state) => {
    Object.assign(
      state.auctions.find((auction) => auction.id === 'a3')!,
      {
        title: ' ',
        description: '',
        startsAt: '',
        endsAt: 'soon',
      },
    );
  });
  const problems = ['title', 'description', 'startsAt', 'endsAt'].map(
    (field) => ({ code: 'AUCTION_INFO_MISSING', field }),
  );
  // Without the auction times, no lot closing time fits them either.
  await expectRefused([
    ...problems,
    { code: 'LOT_CLOSING_TIME_OUTSIDE_AUCTION', lot: chair },
  ]);
});

it('sets staggered closing times in lot-number order and reports later changes', async () => {
  edit((state) => {
    const lot = state.lots.find((item) => item.id === 'l8')!;
    state.lots.push({ ...lot, id: 'l9', lotNumber: 0, title: 'Floor lamp' });
  });
  const auction = await draft();
  const first = new Date(Date.parse(auction.startsAt) + hour).toISOString();
  const saved = (
    await client.put('/management/auctions/a3/closing-schedule', {
      firstClosesAt: first,
      intervalMinutes: 30,
    })
  ).data;
  expect(saved.closingSchedule).toEqual({
    firstClosesAt: first,
    intervalMinutes: 30,
  });
  const lots = (await client.get<ManagedLot[]>('/management/auctions/a3/lots'))
    .data;
  expect(lots.map(({ id, closesAt }) => [id, closesAt])).toEqual([
    ['l9', first],
    ['l8', new Date(Date.parse(first) + hour / 2).toISOString()],
  ]);
  expect(lots[0]).not.toHaveProperty('reservePrice');
  expect((await check()).problems).not.toContainEqual({
    code: 'SCHEDULE_OUTDATED',
  });

  edit((state) => {
    state.lots.find((item) => item.id === 'l8')!.closesAt = first;
  });
  expect((await check()).problems).toContainEqual({
    code: 'SCHEDULE_OUTDATED',
  });
});

it('rejects invalid schedules, published auctions and other roles', async () => {
  const auction = await draft();
  const save = (body: object, id = 'a3') =>
    failure(client.put(`/management/auctions/${id}/closing-schedule`, body));
  const inside = new Date(Date.parse(auction.startsAt) + hour).toISOString();
  // A single lot may close exactly when the auction ends.
  await expect(
    client.put('/management/auctions/a3/closing-schedule', {
      firstClosesAt: auction.endsAt,
      intervalMinutes: 1,
    }),
  ).resolves.toMatchObject({ status: 200 });
  expect(
    await save({ firstClosesAt: auction.startsAt, intervalMinutes: 0 }),
  ).toMatchObject({ status: 422, code: 'INVALID_INPUT' });
  expect(
    await save({
      firstClosesAt: new Date(Date.parse(auction.startsAt) - 1).toISOString(),
      intervalMinutes: 5,
    }),
  ).toMatchObject({ status: 422, code: 'CLOSING_TIME_OUTSIDE_AUCTION' });
  expect(
    await save({ firstClosesAt: inside, intervalMinutes: '5' }),
  ).toMatchObject({ status: 422, code: 'INVALID_INPUT' });
  expect(
    await save({ firstClosesAt: inside, intervalMinutes: 5 }, 'a1'),
  ).toMatchObject({ status: 409, code: 'ALREADY_PUBLISHED' });

  signIn('cataloguer');
  expect(
    await save({ firstClosesAt: inside, intervalMinutes: 5 }),
  ).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  expect(
    await failure(client.post('/management/auctions/a3/publish')),
  ).toMatchObject({ status: 403 });
  sessionStorage.clear();
  expect(
    await failure(client.get('/management/auctions/a3/lots')),
  ).toMatchObject({ status: 401 });
});

it('works out the lifecycle from the auction and lot closing times', async () => {
  const lifecycle = async (id: string) =>
    (await client.get(`/auctions/${id}`)).data.lifecycle;
  // The seeded auction a1 started a day ago; all its lots close in 12 hours.
  expect(await lifecycle('a1')).toBe('open');
  edit((state) => {
    state.lots.find((item) => item.id === 'l1')!.closesAt = new Date(
      now + hour,
    ).toISOString();
  });
  now += 2 * hour;
  expect(await lifecycle('a1')).toBe('closing');
  now += 12 * hour;
  expect(await lifecycle('a1')).toBe('closed');
  expect((await draft()).lifecycle).toBe('draft');
});
