import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GatewayConfig } from './security/gateway.config';
import { useUnversionedApiAlias } from './api-alias';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(GatewayConfig);
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || config.webOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-Name'],
  });
  app.setGlobalPrefix('api');
  useUnversionedApiAlias(app);

  const swagger = new DocumentBuilder()
    .setTitle('AuctionCenter API Gateway')
    .setDescription(
      'Public API. Protected routes use Authorization: Bearer <accessToken> from login or registration. Use Authorize in Swagger and paste the token only. /api/auth/... and /api/v1/auth/... are the same operations.',
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(app, swagger),
  );

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`API gateway listening on ${port}`, 'Bootstrap');
}

void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'API gateway failed to start';
  Logger.error(message, 'Bootstrap');
  process.exit(1);
});
