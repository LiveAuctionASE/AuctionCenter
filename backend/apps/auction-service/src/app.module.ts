import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { AuthGuard } from './auth/auth.guard';
import { AuctionConfig, validateAuctionConfig } from './config/auction.config';
import { RolesGuard } from './auth/roles.guard';
import { DatabaseModule } from './database/database.module';
import { PersistenceModule } from './persistence/persistence.module';
import { AuctionsModule } from './auctions/auctions.module';
import { LotsModule } from './lots/lots.module';
import { RegistrationsModule } from './registrations/registrations.module';
import { LotMediaModule } from './lot-media/lot-media.module';
import { LotHistoryModule } from './lot-history/lot-history.module';
import { UsersRpcModule } from './auth/users-rpc.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'apps/auction-service/.env'],
      validate: validateAuctionConfig,
    }),
    DatabaseModule,
    PersistenceModule,
    AuctionsModule,
    LotsModule,
    RegistrationsModule,
    LotMediaModule,
    LotHistoryModule,
    UsersRpcModule,
  ],
  controllers: [AppController],
  providers: [
    AuctionConfig,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
