import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuctionConfig } from '../config/auction.config';
import { DatabaseService } from './database.service';
import { DatabaseHealthRepository } from './database-health.repository';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [AuctionConfig, DatabaseService, DatabaseHealthRepository],
  exports: [DatabaseService, DatabaseHealthRepository],
})
export class DatabaseModule {}
