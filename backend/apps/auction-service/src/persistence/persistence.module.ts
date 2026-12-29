import { Module } from '@nestjs/common';
import { AuctionsRepository } from '../auctions/auctions.repository';
import { LotsRepository } from '../lots/lots.repository';
import { AuctionRegistrationsRepository } from '../registrations/registrations.repository';
import { LotMediaRepository } from '../lot-media/lot-media.repository';
import { LotHistoryRepository } from '../lot-history/lot-history.repository';

@Module({
  providers: [
    AuctionsRepository,
    LotsRepository,
    AuctionRegistrationsRepository,
    LotMediaRepository,
    LotHistoryRepository,
  ],
  exports: [
    AuctionsRepository,
    LotsRepository,
    AuctionRegistrationsRepository,
    LotMediaRepository,
    LotHistoryRepository,
  ],
})
export class PersistenceModule {}
