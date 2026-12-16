import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { AppModule as UsersAppModule } from '../../users-service/src/app.module';
import { configureApp } from '../../users-service/src/configure-app';
import { DatabaseService } from '../../users-service/src/database/database.service';
import { MailerService } from '../../users-service/src/auth/mailer.service';
import { AppModule as GatewayAppModule } from '../src/app.module';
import { useUnversionedApiAlias } from '../src/api-alias';

describe('Gateway authentication', () => {
  let users: INestApplication;
  let gateway: INestApplication;

  beforeAll(async () => {
    const usersModule = await Test.createTestingModule({
      imports: [UsersAppModule],
    })
      .overrideProvider(MailerService)
      .useValue({
        isConfigured: () => false,
        setTransport: () => undefined,
        sendPasswordReset: async () => undefined,
      })
      .compile();
    users = usersModule.createNestApplication();
    configureApp(users);
    await users.listen(0);
    const address = users.getHttpServer().address();
    const port = typeof address === 'object' && address ? address.port : 0;
    process.env.USERS_SERVICE_URL = `http://127.0.0.1:${port}`;

    const gatewayModule = await Test.createTestingModule({
      imports: [GatewayAppModule],
    }).compile();
    gateway = gatewayModule.createNestApplication();
    gateway.setGlobalPrefix('api');
    useUnversionedApiAlias(gateway);
    const swagger = new DocumentBuilder()
      .setTitle('AuctionCenter API Gateway')
      .setVersion('1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
      .build();
    SwaggerModule.setup(
      'api/docs',
      gateway,
      SwaggerModule.createDocument(gateway, swagger),
    );
    await gateway.init();
  });

  afterAll(async () => {
    const database = users.get(DatabaseService);
    await database.query(`DELETE FROM users WHERE email LIKE 'e2e-gw-%'`);
    await gateway.close();
    await users.close();
  });

  it('returns a Bearer token and documents public routes without a lock', async () => {
    const email = `e2e-gw-${Date.now()}@example.com`;
    const guest = await request(gateway.getHttpServer())
      .get('/api/auth/session')
      .expect(200);
    expect(guest.body).toEqual({ user: null });

    const registered = await request(gateway.getHttpServer())
      .post('/api/auth/register')
      .send({ name: 'Gateway User', email, password: 'SecurePassword123!' })
      .expect(201);
    expect(registered.body.user.roles).toEqual(['bidder']);
    expect(registered.body.accessToken).toEqual(expect.any(String));
    const token = registered.body.accessToken as string;

    const session = await request(gateway.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(session.body.user.email).toBe(email);

    await request(gateway.getHttpServer())
      .get('/api/auth/sessions')
      .expect(401);
    await request(gateway.getHttpServer())
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(gateway.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    await request(gateway.getHttpServer())
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    const docs = await request(gateway.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    const schemes = docs.body.components?.securitySchemes ?? {};
    const bearer = Object.values(schemes).find(
      (scheme) =>
        typeof scheme === 'object' &&
        scheme !== null &&
        'scheme' in scheme &&
        scheme.scheme === 'bearer',
    );
    expect(bearer).toBeTruthy();
    const login = docs.body.paths?.['/api/v1/auth/login']?.post;
    const logout = docs.body.paths?.['/api/v1/auth/logout']?.post;
    const lookup = docs.body.paths?.['/api/v1/auth/session']?.get;
    expect(login.security ?? []).toEqual([]);
    expect(logout.security?.length).toBeGreaterThan(0);
    expect(lookup.security).toEqual([{ bearer: [] }, {}]);
  });
});
