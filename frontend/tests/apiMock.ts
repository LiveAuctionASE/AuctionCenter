import type { Page } from './fixtures';
import { corsHeaders } from './fixtures';
import type { Role, User } from '../src/types/auth';
export const makeUser = (roles: Role[] = ['bidder']): User => ({
  id: 'u1',
  name: 'Alex',
  email: 'alex@example.com',
  status: 'active',
  roles,
});
export const registration = {
  id: 'r1',
  userId: 'u1',
  bidderName: 'Alex',
  bidderEmail: 'alex@example.com',
  termsVersion: 'v1',
  acceptedAt: '2026-12-14T10:00:00Z',
  status: 'pending' as const,
};
export const managedAuction = {
  id: 'a1',
  title: 'Classic vehicles',
  description: 'Vehicles',
  startsAt: '2027-01-15T10:00:00Z',
  endsAt: '2027-01-15T20:00:00Z',
  lotCount: 1,
  status: 'draft' as const,
};
export type ApiRequest = {
  path: string;
  query: Record<string, string>;
  method: string;
  body: Record<string, unknown>;
  authorization?: string;
};
type Reply = { status?: number; json?: unknown };
export async function mockApi(
  page: Page,
  handler: (request: ApiRequest) => Reply | undefined,
) {
  const received: ApiRequest[] = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    const entry = {
      path: new URL(request.url()).pathname.replace('/api', ''),
      query: Object.fromEntries(new URL(request.url()).searchParams),
      method: request.method(),
      body: (request.postDataJSON() ?? {}) as Record<string, unknown>,
      authorization: request.headers().authorization,
    };
    received.push(entry);
    const reply = handler(entry);
    if (!reply) {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: reply.status ?? 200,
      headers: corsHeaders,
      ...reply,
    });
  });
  return received;
}
export function sessionReply(user: User | null) {
  return { json: { user } };
}
