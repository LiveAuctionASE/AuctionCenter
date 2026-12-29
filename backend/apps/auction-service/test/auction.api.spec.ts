import {
  StandardSchemaValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Reflector } from '@nestjs/core';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { AppModule } from '../src/app.module';
import { ApiException } from '../src/common/api.exception';
import { DatabaseService } from '../src/database/database.service';
import { AuctionsController } from '../src/auctions/auctions.controller';
import {
  auctionQuerySchema,
  createAuctionSchema,
} from '../src/auctions/dto/auction.dto';
import { paginationSchema } from '../src/common/dto/pagination.dto';
import { RolesGuard } from '../src/auth/roles.guard';
import { REQUIRED_ROLES } from '../src/auth/auth-context';

describe('Auction Service HTTP API', () => {
  let app: INestApplication;
  let database: { query: jest.Mock; transaction: jest.Mock };

  beforeAll(async () => {
    database = {
      query: jest
        .fn()
        .mockResolvedValue({ rows: [{ total: '0' }], rowCount: 0 }),
      transaction: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue(database)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new StandardSchemaValidationPipe({
        errorHttpStatusCode: 422,
        exceptionFactory: (issues: readonly StandardSchemaV1.Issue[]) =>
          new ApiException(
            422,
            'VALIDATION_ERROR',
            'Validation failed',
            issues.map((issue) => ({
              field: issue.path?.map(String).join('.') || 'body',
              message: issue.message,
            })),
          ),
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('returns a public paginated auction list through the controller', async () => {
    database.query
      .mockReset()
      .mockResolvedValueOnce({ rows: [{ total: '0' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 });

    const response = await app
      .get(AuctionsController)
      .list(auctionQuerySchema.parse({}), undefined);

    expect(response).toEqual({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it('rejects unauthenticated auction management at the controller boundary', () => {
    createAuctionSchema.parse({
      title: 'Private draft',
      currencyCode: 'EUR',
      startsAt: '2037-01-15T10:00:00Z',
      endsAt: '2037-01-15T18:00:00Z',
    });
    const guard = new RolesGuard(app.get(Reflector));
    const handler = () => undefined;
    Reflect.defineMetadata(REQUIRED_ROLES, ['admin'], handler);
    const context = {
      getHandler: () => handler,
      getClass: () => AuctionsController,
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(context)).toThrow(ApiException);
  });

  it('rejects invalid pagination input with the shared schema', () => {
    expect(paginationSchema.safeParse({ page: '0' }).success).toBe(false);
  });

  it('documents protected and public auction operations in OpenAPI', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Auction API test')
        .setVersion('1')
        .addBearerAuth()
        .build(),
    );
    expect(document.paths['/api/v1/auctions']?.post?.security).toEqual([
      { bearer: [] },
    ]);
    expect(document.paths['/api/v1/auctions']?.get?.security).toBeUndefined();
    expect(document.paths['/api/v1/lots/{id}']?.get).toBeDefined();
  });
});
