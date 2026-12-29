import { Logger, StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { AppModule } from './app.module';
import { useUnversionedApiAlias } from './api-alias';
import { ApiException } from './common/api.exception';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  useUnversionedApiAlias(app);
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
  const configuredOrigins = [
    process.env.WEB_APP_ORIGIN,
    ...(process.env.WEB_APP_ORIGINS ?? '').split(','),
  ]
    .map((origin) => origin?.trim())
    .filter((origin): origin is string => Boolean(origin));
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => callback(null, !origin || configuredOrigins.includes(origin)),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  const documentConfig = new DocumentBuilder()
    .setTitle('LiveBid Auction Service')
    .setDescription(
      'Auctions, lots, bidder registrations, and media references. Public reads show published content; management endpoints require current Users Service roles, validated through RabbitMQ RPC. Media upload remains in Media Service.',
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(app, documentConfig),
  );
  await app.init();
  const port = Number(process.env.PORT ?? 3003);
  await app.listen(port, '0.0.0.0');
  Logger.log(`Auction Service listening on ${port}`, 'Bootstrap');
}

void bootstrap().catch((error: unknown) => {
  Logger.error(
    error instanceof Error ? error.message : 'Auction Service failed to start',
    'Bootstrap',
  );
  process.exit(1);
});
