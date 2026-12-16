import { roles } from '../types/auth';
import { emailError, newPasswordError } from '../utils/validation';
import { check, password, requireUser, value } from './http';
import {
  currentAccount,
  demoDigest,
  endSession,
  publicUser,
  seedDemo,
  startSession,
} from './store';
import type { DemoContext, DemoRoute } from './types';
async function verifyPassword(ctx: DemoContext) {
  const account = requireUser(ctx);
  check(
    account.passwordHash ===
      (await demoDigest(password(ctx, 'currentPassword'))),
    403,
    'CURRENT_PASSWORD_INVALID',
  );
  return account;
}
function validDetails(ctx: DemoContext) {
  const email = value(ctx, 'email').toLowerCase();
  check(value(ctx, 'name') && !emailError(email));
  return email;
}
async function register(ctx: DemoContext) {
  const email = validDetails(ctx);
  check(!newPasswordError(password(ctx)));
  check(
    !ctx.state.accounts.some((account) => account.email === email),
    409,
    'EMAIL_TAKEN',
  );
  const account = {
    id: crypto.randomUUID(),
    name: value(ctx, 'name'),
    email,
    roles: ['bidder' as const],
    status: 'active' as const,
    sessionVersion: 1,
    passwordHash: await demoDigest(password(ctx)),
  };
  ctx.state.accounts.push(account);
  startSession(account, ctx.sessions);
  return { accessToken: crypto.randomUUID(), user: publicUser(account) };
}
async function login(ctx: DemoContext) {
  const account = ctx.state.accounts.find(
    (item) => item.email === value(ctx, 'email').toLowerCase(),
  );
  check(
    account && account.passwordHash === (await demoDigest(password(ctx))),
    401,
    'INVALID_CREDENTIALS',
  );
  check(account.status === 'active', 401, 'ACCOUNT_DISABLED');
  startSession(account, ctx.sessions);
  return { accessToken: crypto.randomUUID(), user: publicUser(account) };
}
async function updateProfile(ctx: DemoContext) {
  const account = await verifyPassword(ctx);
  const email = validDetails(ctx);
  check(
    !ctx.state.accounts.some(
      (item) => item.id !== account.id && item.email === email,
    ),
    409,
    'EMAIL_TAKEN',
  );
  if (email !== account.email)
    ctx.state.outbox = ctx.state.outbox.filter(
      (mail) => mail.userId !== account.id,
    );
  Object.assign(account, { email, name: value(ctx, 'name') });
  return publicUser(account);
}
async function changePassword(ctx: DemoContext) {
  const account = await verifyPassword(ctx);
  check(!newPasswordError(password(ctx)));
  account.passwordHash = await demoDigest(password(ctx));
  account.sessionVersion += 1;
  ctx.state.outbox = ctx.state.outbox.filter(
    (mail) => mail.userId !== account.id,
  );
  endSession(ctx.sessions);
}
function requestReset(ctx: DemoContext) {
  const email = value(ctx, 'email').toLowerCase();
  check(!emailError(email));
  const account = ctx.state.accounts.find(
    (item) => item.email === email && item.status === 'active',
  );
  if (account) {
    ctx.state.outbox = ctx.state.outbox.filter(
      (mail) => mail.userId !== account.id,
    );
    ctx.state.outbox.push({
      token: crypto.randomUUID(),
      userId: account.id,
      email,
      expiresAt: ctx.now + 30 * 60_000,
      used: false,
    });
  }
}
async function resetPassword(ctx: DemoContext) {
  const mail = ctx.state.outbox.find(
    (item) => item.token === value(ctx, 'token'),
  );
  check(mail && !mail.used && mail.expiresAt > ctx.now, 400, 'INVALID_TOKEN');
  const account = ctx.state.accounts.find(
    (item) => item.id === mail.userId && item.status === 'active',
  );
  check(account, 400, 'INVALID_TOKEN');
  check(!newPasswordError(password(ctx)));
  account.passwordHash = await demoDigest(password(ctx));
  account.sessionVersion += 1;
  mail.used = true;
}
function updateAccess(ctx: DemoContext, id: string) {
  requireUser(ctx, ['admin']);
  const account = ctx.state.accounts.find((item) => item.id === id);
  check(account, 404, 'NOT_FOUND');
  const requested = ctx.body.roles;
  check(
    Array.isArray(requested) &&
      requested.length > 0 &&
      requested.every((role) => roles.includes(role)),
  );
  check(['active', 'disabled'].includes(value(ctx, 'status')));
  const losesAdmin =
    value(ctx, 'status') === 'disabled' || !requested.includes('admin');
  if (
    account.status === 'active' &&
    account.roles.includes('admin') &&
    losesAdmin
  )
    check(
      ctx.state.accounts.some(
        (item) =>
          item.id !== id &&
          item.status === 'active' &&
          item.roles.includes('admin'),
      ),
      409,
      'LAST_ADMIN',
    );
  account.roles = requested;
  account.status = value(ctx, 'status') === 'disabled' ? 'disabled' : 'active';
  return publicUser(account);
}
export const authRoutes: DemoRoute[] = [
  {
    method: 'get',
    path: /^\/auth\/session$/,
    handle: (ctx) => {
      const account = currentAccount(ctx.state, ctx.sessions);
      if (!account) endSession(ctx.sessions);
      return {
        user: account ? publicUser(account) : null,
      };
    },
  },
  { method: 'post', path: /^\/auth\/register$/, handle: register },
  { method: 'post', path: /^\/auth\/login$/, handle: login },
  {
    method: 'post',
    path: /^\/auth\/logout$/,
    handle: (ctx) => {
      endSession(ctx.sessions);
    },
  },
  { method: 'patch', path: /^\/account$/, handle: updateProfile },
  {
    method: 'post',
    path: /^\/account\/change-password$/,
    handle: changePassword,
  },
  { method: 'post', path: /^\/auth\/forgot-password$/, handle: requestReset },
  { method: 'post', path: /^\/auth\/reset-password$/, handle: resetPassword },
  {
    method: 'get',
    path: /^\/admin\/accounts$/,
    handle: (ctx) => {
      requireUser(ctx, ['admin']);
      const search = String(ctx.query.search ?? '').toLowerCase();
      const page = Number(ctx.query.page ?? 1);
      const limit = Number(ctx.query.limit ?? 100);
      return ctx.state.accounts
        .filter((account) =>
          `${account.name} ${account.email}`.toLowerCase().includes(search),
        )
        .slice((page - 1) * limit, page * limit)
        .map(publicUser);
    },
  },
  {
    method: 'patch',
    path: /^\/admin\/accounts\/([^/]+)$/,
    handle: (ctx, match) => updateAccess(ctx, match[1]),
  },
  // These controls are only loaded by the explicitly enabled development adapter.
  {
    method: 'get',
    path: /^\/demo\/state$/,
    handle: (ctx) => ({
      accounts: ctx.state.accounts.map(publicUser),
      outbox: ctx.state.outbox,
    }),
  },
  {
    method: 'post',
    path: /^\/demo\/sign-in$/,
    handle: (ctx) => {
      const account = ctx.state.accounts.find(
        (item) => item.id === value(ctx, 'userId') && item.status === 'active',
      );
      check(account, 403, 'FORBIDDEN');
      startSession(account, ctx.sessions);
      return publicUser(account);
    },
  },
  {
    method: 'post',
    path: /^\/demo\/reset$/,
    handle: async (ctx) => {
      Object.assign(ctx.state, await seedDemo(ctx.now));
      endSession(ctx.sessions);
    },
  },
  {
    method: 'post',
    path: /^\/demo\/end-session$/,
    handle: (ctx) => {
      endSession(ctx.sessions);
    },
  },
  {
    method: 'post',
    path: /^\/demo\/expire-reset$/,
    handle: (ctx) => {
      const mail = ctx.state.outbox.find(
        (item) => item.token === value(ctx, 'token'),
      );
      check(mail, 404, 'NOT_FOUND');
      mail.expiresAt = ctx.now - 1;
    },
  },
];
