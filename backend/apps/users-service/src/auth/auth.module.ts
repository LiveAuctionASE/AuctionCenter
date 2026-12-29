import {
  Module,
  RequestMethod,
  type NestModule,
  type MiddlewareConsumer,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ApiExceptionFilter } from '../common/api-exception.filter';
import { UsersModule } from '../users/users.module';
import { SessionsModule } from '../sessions/sessions.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccessAuthGuard } from './guards/access-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { InternalAuthMiddleware } from './internal-auth.middleware';
import { InternalController } from './internal.controller';
import { UsersRpcController } from './users-rpc.controller';
import { MailerService } from './mailer.service';

@Module({
  imports: [UsersModule, SessionsModule],
  controllers: [AuthController, InternalController, UsersRpcController],
  providers: [
    AuthService,
    MailerService,
    { provide: APP_GUARD, useClass: AccessAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(InternalAuthMiddleware)
      .exclude(
        { path: 'health', method: RequestMethod.GET },
        { path: 'health/database', method: RequestMethod.GET },
        { path: 'docs', method: RequestMethod.GET },
        { path: 'docs/{*path}', method: RequestMethod.GET },
        { path: '{*path}/health', method: RequestMethod.GET },
        { path: '{*path}/health/database', method: RequestMethod.GET },
      )
      .forRoutes('{*path}');
  }
}
