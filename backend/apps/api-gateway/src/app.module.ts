import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { AuctionGatewayController } from './proxy/auction-gateway.controller';
import {
  AccountGatewayController,
  AdminGatewayController,
  AuthGatewayController,
} from './auth/auth-gateway.controller';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersProxyService } from './proxy/users-proxy.service';
import { AuctionProxyService } from './proxy/auction-proxy.service';
import { GatewayConfig } from './security/gateway.config';
import { JwtVerifierService } from './security/jwt-verifier.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'apps/api-gateway/.env'],
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        verifyOptions: {
          issuer: config.get<string>('JWT_ISSUER') ?? 'livebid-auth',
          audience: config.get<string>('JWT_AUDIENCE') ?? 'livebid-api',
          algorithms: ['HS256' as const],
        },
      }),
    }),
  ],
  controllers: [
    AppController,
    AuthGatewayController,
    AccountGatewayController,
    AdminGatewayController,
    AuctionGatewayController,
  ],
  providers: [
    AppService,
    GatewayConfig,
    JwtVerifierService,
    UsersProxyService,
    AuctionProxyService,
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
