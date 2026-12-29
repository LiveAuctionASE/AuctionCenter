import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module';
import { DatabaseModule } from '../database/database.module';
import { AuctionsController } from './auctions.controller';
import { InternalAuctionsController } from './internal-auctions.controller';
import { AuctionsService } from './auctions.service';
import { BiddingContextService } from './bidding-context.service';
import { LotsModule } from '../lots/lots.module';
import { InternalServiceGuard } from '../auth/internal-service.guard';
import { UsersRpcModule } from '../auth/users-rpc.module';

@Module({
  imports: [PersistenceModule, DatabaseModule, LotsModule, UsersRpcModule],
  controllers: [AuctionsController, InternalAuctionsController],
  providers: [AuctionsService, BiddingContextService, InternalServiceGuard],
})
export class AuctionsModule {}
