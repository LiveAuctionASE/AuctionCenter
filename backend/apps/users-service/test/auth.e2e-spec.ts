import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { sha256 } from '../src/common/crypto.util';
import { configureApp } from '../src/configure-app';
import { DatabaseService } from '../src/database/database.service';
import { MailerService } from '../src/auth/mailer.service';
import { PasswordService } from '../src/security/password.service';
import { SessionsService } from '../src/sessions/sessions.service';
import { UsersRepository } from '../src/users/users.repository';

const INTERNAL = process.env.INTERNAL_SERVICE_TOKEN ?? '';
const SECRET = process.env.JWT_ACCESS_SECRET ?? '';
const resetTokens: string[] = [];
const PASSWORD = 'SecurePassword123!';

describe('Authentication acceptance', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue({
        isConfigured: () => true,
        setTransport: () => undefined,
        sendPasswordReset: async (_to: string, token: string) => {
          resetTokens.push(token);
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    database = app.get(DatabaseService);
    await database.query(`DELETE FROM users WHERE email LIKE 'e2e-%'`);
  });

  afterAll(async () => {
    await database.query(`DELETE FROM users WHERE email LIKE 'e2e-%'`);
    await app.close();
  });

  function http() {
    const server = request(app.getHttpServer());
    const call =
      (method: 'get' | 'post' | 'patch' | 'delete') => (url: string) =>
        server[method](url).set('x-internal-service-token', INTERNAL);
    return {
      get: call('get'),
      post: call('post'),
      patch: call('patch'),
      delete: call('delete'),
    };
  }

  function auth(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  async function register(name = 'User A', password = PASSWORD) {
    const email = `e2e-${randomUUID()}@example.com`;
    const response = await http()
      .post('/api/v1/auth/register')
      .send({ name, email, password, roles: ['admin'], status: 'disabled' })
      .expect(201);
    return {
      email,
      password,
      token: response.body.accessToken as string,
      user: response.body.user,
    };
  }

  async function login(email: string, password: string) {
    const response = await http()
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return {
      token: response.body.accessToken as string,
      user: response.body.user,
    };
  }

  it('serves health without the internal token', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
    const connected = await request(app.getHttpServer())
      .get('/api/health/database')
      .expect(200);
    expect(connected.body.status).toBe('connected');
  });

  it('registers, authenticates with Bearer, and keeps sessions in the database', async () => {
    const guest = await http().get('/api/auth/session').expect(200);
    expect(guest.body).toEqual({ user: null });
    expect(guest.headers['cache-control']).toContain('no-store');

    const created = await register();
    expect(created.user).toMatchObject({
      name: 'User A',
      email: created.email,
      roles: ['bidder'],
      status: 'active',
    });
    expect(created.user.passwordHash).toBeUndefined();
    expect(created.token).toEqual(expect.any(String));
    expect(created.token.split('.')).toHaveLength(3);

    const claims = jwt.decode(created.token) as {
      sub: string;
      sessionId: string;
      roles?: unknown;
    };
    expect(claims.roles).toBeUndefined();
    const stored = await database.query(
      'SELECT id, user_id, is_active FROM user_sessions WHERE id = $1',
      [claims.sessionId],
    );
    expect(stored.rows[0]).toMatchObject({
      user_id: claims.sub,
      is_active: true,
    });

    const session = await http()
      .get('/api/auth/session')
      .set(auth(created.token))
      .expect(200);
    expect(session.body.user.email).toBe(created.email);

    await http().get('/api/auth/sessions').expect(401);
    await http().get('/api/auth/sessions').set(auth(created.token)).expect(200);

    const second = await login(created.email, created.password);
    const secondClaims = jwt.decode(second.token) as { sessionId: string };
    expect(secondClaims.sessionId).not.toBe(claims.sessionId);
    const sessions = await http()
      .get('/api/auth/sessions')
      .set(auth(created.token))
      .expect(200);
    expect(sessions.body).toHaveLength(2);

    await http()
      .delete(`/api/auth/sessions/${claims.sessionId}`)
      .set(auth(second.token))
      .expect(204);
    await http()
      .get('/api/admin/accounts')
      .set(auth(created.token))
      .expect(401);
    await http().get('/api/auth/sessions').set(auth(second.token)).expect(200);

    await http()
      .post('/api/auth/logout-all')
      .set(auth(second.token))
      .expect(204);
    await http().get('/api/auth/sessions').set(auth(second.token)).expect(401);

    const expired = jwt.sign(
      { sub: claims.sub, sessionId: secondClaims.sessionId, jti: randomUUID() },
      SECRET,
      { expiresIn: -1, issuer: 'livebid-auth', audience: 'livebid-api' },
    );
    await http().get('/api/auth/sessions').set(auth(expired)).expect(401);
    const forged = `${second.token.slice(0, -2)}aa`;
    await http().get('/api/auth/sessions').set(auth(forged)).expect(401);

    const fresh = await login(created.email, created.password);
    const freshClaims = jwt.decode(fresh.token) as {
      sub: string;
      sessionId: string;
    };
    const unknownSession = jwt.sign(
      { sub: freshClaims.sub, sessionId: randomUUID(), jti: randomUUID() },
      SECRET,
      { issuer: 'livebid-auth', audience: 'livebid-api' },
    );
    await http()
      .get('/api/auth/sessions')
      .set(auth(unknownSession))
      .expect(401);

    const other = await register('Other');
    const otherClaims = jwt.decode(other.token) as { sessionId: string };
    const crossed = jwt.sign(
      {
        sub: freshClaims.sub,
        sessionId: otherClaims.sessionId,
        jti: randomUUID(),
      },
      SECRET,
      { issuer: 'livebid-auth', audience: 'livebid-api' },
    );
    await http().get('/api/auth/sessions').set(auth(crossed)).expect(401);

    const admin = await createAdmin();
    const adminLogin = await login(admin.email, admin.password);
    await http()
      .patch(`/api/admin/accounts/${freshClaims.sub}`)
      .set(auth(adminLogin.token))
      .send({ roles: ['bidder'], status: 'disabled' })
      .expect(200);
    await http().get('/api/auth/sessions').set(auth(fresh.token)).expect(401);
    await http()
      .post('/api/auth/login')
      .send({ email: created.email, password: created.password })
      .expect(401);

    await http()
      .patch(`/api/admin/accounts/${freshClaims.sub}`)
      .set(auth(adminLogin.token))
      .send({ roles: ['bidder', 'cataloguer'], status: 'active' })
      .expect(200);
    const restored = await login(created.email, created.password);
    const restoredSession = await http()
      .get('/api/auth/session')
      .set(auth(restored.token))
      .expect(200);
    expect(restoredSession.body.user.roles).toEqual(['bidder', 'cataloguer']);
    await http()
      .get('/api/admin/accounts')
      .set(auth(restored.token))
      .expect(403);

    await http()
      .patch(`/api/admin/accounts/${freshClaims.sub}`)
      .set(auth(adminLogin.token))
      .send({ roles: ['bidder', 'admin'], status: 'active' })
      .expect(200);
    const promoted = await http()
      .get('/api/auth/session')
      .set(auth(restored.token))
      .expect(200);
    expect(promoted.body.user.roles).toContain('admin');
    await http()
      .get('/api/admin/accounts')
      .set(auth(restored.token))
      .expect(200);

    const deviceA = await login(created.email, created.password);
    const deviceB = await login(created.email, created.password);
    await http()
      .patch('/api/account')
      .set(auth(deviceA.token))
      .send({
        name: 'User A',
        email: created.email,
        currentPassword: 'not-the-password',
      })
      .expect(403);
    await http()
      .post('/api/account/change-password')
      .set(auth(deviceA.token))
      .send({ currentPassword: created.password, password: 'NewPassword123!' })
      .expect(204);
    await http().get('/api/auth/sessions').set(auth(deviceA.token)).expect(401);
    await http().get('/api/auth/sessions').set(auth(deviceB.token)).expect(401);
    await http()
      .post('/api/auth/login')
      .send({ email: created.email, password: created.password })
      .expect(401);

    const afterChange = await login(created.email, 'NewPassword123!');
    resetTokens.length = 0;
    await http()
      .post('/api/auth/forgot-password')
      .send({ email: created.email })
      .expect(204);
    await http()
      .post('/api/auth/forgot-password')
      .send({ email: 'missing-e2e@example.com' })
      .expect(204);
    expect(resetTokens).toHaveLength(1);
    await http()
      .post('/api/auth/reset-password')
      .send({ token: resetTokens[0], password: 'RecoveredPassword123!' })
      .expect(204);
    await http()
      .get('/api/auth/sessions')
      .set(auth(afterChange.token))
      .expect(401);
    await http()
      .post('/api/auth/reset-password')
      .send({ token: resetTokens[0], password: 'RecoveredPassword123!' })
      .expect(400);
    await login(created.email, 'RecoveredPassword123!');

    const expiredToken = `expired-${randomUUID()}`;
    await database.query(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, now() - interval '1 minute')`,
      [randomUUID(), freshClaims.sub, sha256(expiredToken)],
    );
    await http()
      .post('/api/auth/reset-password')
      .send({ token: expiredToken, password: 'AnotherPassword123!' })
      .expect(400);

    await http()
      .patch(`/api/admin/accounts/${freshClaims.sub}`)
      .set(auth(adminLogin.token))
      .send({ roles: ['bidder'], status: 'active' })
      .expect(200);
    await http()
      .patch(`/api/admin/accounts/${admin.id}`)
      .set(auth(adminLogin.token))
      .send({ roles: ['bidder'], status: 'disabled' })
      .expect(409);

    const duplicate = await http()
      .post('/api/auth/register')
      .send({
        name: 'User A',
        email: created.email.toUpperCase(),
        password: 'RecoveredPassword123!',
      });
    expect(duplicate.status).toBe(409);
    await http()
      .post('/api/auth/register')
      .send({
        name: 'Short',
        email: `e2e-${randomUUID()}@example.com`,
        password: 'short',
      })
      .expect(422);
    await http()
      .post('/api/auth/register')
      .send({
        name: 'Plain',
        email: `e2e-${randomUUID()}@example.com`,
        password: 'password123',
      })
      .expect(422);

    const samples: number[] = [];
    const sessionsService = app.get(SessionsService);
    const live = await login(created.email, 'RecoveredPassword123!');
    const liveClaims = jwt.decode(live.token) as {
      sub: string;
      sessionId: string;
    };
    for (let index = 0; index < 50; index += 1) {
      const started = performance.now();
      await sessionsService.validateSession(
        liveClaims.sub,
        liveClaims.sessionId,
      );
      samples.push(performance.now() - started);
    }
    samples.sort((left, right) => left - right);
    const p95 = samples[Math.floor(samples.length * 0.95)] ?? 0;
    expect(p95).toBeLessThan(100);

    await http().post('/api/auth/logout').set(auth(live.token)).expect(204);
    await http().get('/api/auth/sessions').set(auth(live.token)).expect(401);
  });

  async function createAdmin(): Promise<{
    id: string;
    email: string;
    password: string;
  }> {
    const password = 'AdminPassword123!';
    const email = `e2e-admin-${randomUUID()}@example.com`;
    const users = app.get(UsersRepository);
    const passwords = app.get(PasswordService);
    const created = await users.create({
      name: 'Admin',
      email,
      passwordHash: await passwords.hash(password),
      roles: ['admin'],
      status: 'active',
    });
    return { id: created.id, email, password };
  }
});

describe('concurrent recovery and last administrator', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue({
        isConfigured: () => true,
        setTransport: () => undefined,
        sendPasswordReset: async (_to: string, token: string) => {
          resetTokens.push(token);
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    const database = app.get(DatabaseService);
    await database.query(`DELETE FROM users WHERE email LIKE 'e2e-%'`);
    await app.close();
  });

  function http() {
    const server = request(app.getHttpServer());
    const call =
      (method: 'get' | 'post' | 'patch' | 'delete') => (url: string) =>
        server[method](url).set('x-internal-service-token', INTERNAL);
    return {
      get: call('get'),
      post: call('post'),
      patch: call('patch'),
      delete: call('delete'),
    };
  }

  it('lets only one concurrent reset consume the token', async () => {
    const email = `e2e-${randomUUID()}@example.com`;
    await http()
      .post('/api/auth/register')
      .send({ name: 'Race', email, password: PASSWORD })
      .expect(201);
    resetTokens.length = 0;
    await http().post('/api/auth/forgot-password').send({ email }).expect(204);
    const token = resetTokens.at(-1)!;
    const results = await Promise.all([
      http()
        .post('/api/auth/reset-password')
        .send({ token, password: 'RacePassword123!' }),
      http()
        .post('/api/auth/reset-password')
        .send({ token, password: 'RacePassword123!' }),
    ]);
    const statuses = results
      .map((result) => result.status)
      .sort((left, right) => left - right);
    expect(statuses).toEqual([204, 400]);
  });
});
