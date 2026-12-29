import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { RPC_QUEUES } from '@auctioncenter/messaging-contracts';
import { UsersRpcClient, USERS_RPC_CLIENT } from './users-rpc.client';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: USERS_RPC_CLIENT,
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.RMQ,
          options: {
            urls: [
              config.get<string>('RABBITMQ_URL') ?? 'amqp://127.0.0.1:5672',
            ],
            queue: RPC_QUEUES.users,
            queueOptions: { durable: true },
            headers: {
              'x-internal-service-token': config.getOrThrow<string>(
                'INTERNAL_SERVICE_TOKEN',
              ),
            },
            socketOptions: {
              heartbeatIntervalInSeconds: 30,
              reconnectTimeInSeconds: 5,
            },
          },
        }),
      },
    ]),
  ],
  providers: [UsersRpcClient],
  exports: [UsersRpcClient],
})
export class UsersRpcModule {}
