import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module';
import { DatabaseModule } from '../database/database.module';
import { MediaServiceIntegrationModule } from '../integrations/media-service/media-service.module';
import { LotMediaController } from './lot-media.controller';
import { LotMediaService } from './lot-media.service';

@Module({
  imports: [PersistenceModule, DatabaseModule, MediaServiceIntegrationModule],
  controllers: [LotMediaController],
  providers: [LotMediaService],
})
export class LotMediaModule {}
