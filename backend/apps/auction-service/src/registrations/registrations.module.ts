import { Module } from '@nestjs/common';
import { PersistenceModule } from '../persistence/persistence.module';
import { DatabaseModule } from '../database/database.module';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

@Module({
  imports: [PersistenceModule, DatabaseModule],
  controllers: [RegistrationsController],
  providers: [RegistrationsService],
})
export class RegistrationsModule {}
