import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Transport, type MicroserviceOptions } from '@nestjs/microservices';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { RPC_QUEUES } from '@auctioncenter/messaging-contracts';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';
import { UsersService } from './users/users.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const configService = app.get(ConfigService);
  const prefetchCount = Number(
    configService.get<string>('RABBITMQ_PREFETCH_COUNT') ?? 10,
  );
  if (!Number.isInteger(prefetchCount) || prefetchCount <= 0) {
    throw new Error('RABBITMQ_PREFETCH_COUNT must be a positive integer');
  }
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [
        configService.get<string>('RABBITMQ_URL') ?? 'amqp://127.0.0.1:5672',
      ],
      queue: RPC_QUEUES.users,
      queueOptions: { durable: true },
      prefetchCount,
      noAck: true,
      socketOptions: {
        heartbeatIntervalInSeconds: 30,
        reconnectTimeInSeconds: 5,
      },
    },
  });
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('AuctionCenter Users Service')
    .setDescription(
      'Authentication, users, sessions and permissions. Send Authorization: Bearer <accessToken> on protected routes. Controller paths include v1, for example /api/v1/auth/login. /api/auth/login is the same operation.',
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // Run database migrations and provider initialization before querying accounts.
  await app.init();
  await app.get(UsersService).bootstrapAdmin();
  await app.startAllMicroservices();
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');
  Logger.log(`Users service listening on ${port}`, 'Bootstrap');
}

void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Users service failed to start';
  Logger.error(message, 'Bootstrap');
  process.exit(1);
});
