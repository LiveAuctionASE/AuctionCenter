import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { UsersProxyService } from '../proxy/users-proxy.service';
import { AuthGatewayController } from './auth-gateway.controller';

describe('Swagger authentication declarations', () => {
  let app: INestApplication;
  let document: OpenAPIObject;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthGatewayController],
      providers: [{ provide: UsersProxyService, useValue: {} }],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('lets Swagger attach the authorized token to optional session lookup', () => {
    expect(document.paths['/api/v1/auth/session'].get?.security).toEqual([
      { bearer: [] },
      {},
    ]);
  });

  it('keeps login and registration public and logout protected', () => {
    for (const path of ['login', 'register']) {
      expect(
        document.paths[`/api/v1/auth/${path}`].post?.security ?? [],
      ).toEqual([]);
    }
    expect(document.paths['/api/v1/auth/logout'].post?.security).toEqual([
      { bearer: [] },
    ]);
  });
});
