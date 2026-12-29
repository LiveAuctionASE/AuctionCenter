import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module';
import { DatabaseModule } from '../database/database.module';
import { LotHistoryController } from './lot-history.controller';
import { LotHistoryService } from './lot-history.service';

@Module({
  imports: [PersistenceModule, DatabaseModule],
  controllers: [LotHistoryController],
  providers: [LotHistoryService],
})
export class LotHistoryModule {}
