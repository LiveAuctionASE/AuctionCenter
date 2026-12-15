import { Module } from '@nestjs/common';
import { RecoveryRepository } from '../recovery/recovery.repository';
import { SessionsModule } from '../sessions/sessions.module';
import { AccountController } from './account.controller';
import { AdminController } from './admin.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  imports: [SessionsModule],
  controllers: [AccountController, AdminController],
  providers: [UsersRepository, UsersService, RecoveryRepository],
  exports: [UsersRepository, UsersService, RecoveryRepository],
})
export class UsersModule {}
