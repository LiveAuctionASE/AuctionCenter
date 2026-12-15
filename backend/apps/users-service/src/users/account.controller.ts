import {
  Body,
  Controller,
  HttpCode,
  Patch,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoStoreInterceptor } from '../auth/no-store.interceptor';
import { CurrentUser } from '../auth/decorators';
import {
  changePasswordBodySchema,
  profileBodySchema,
  type ChangePasswordBody,
  type ProfileBody,
} from '../auth/dto/schemas';
import type { AuthUser } from '../domain/user';
import { UsersService } from './users.service';

@ApiTags('account')
@ApiBearerAuth()
@UseInterceptors(NoStoreInterceptor)
@Controller('v1/account')
export class AccountController {
  constructor(private readonly users: UsersService) {}

  @Patch()
  @ApiOperation({ summary: 'Update the authenticated user name and email' })
  update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: profileBodySchema }) body: ProfileBody,
  ) {
    return this.users.updateProfile(user.id, body);
  }

  @Post('change-password')
  @HttpCode(204)
  @ApiOperation({ summary: 'Change the password and revoke every session' })
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordBodySchema }) body: ChangePasswordBody,
  ) {
    await this.users.changePassword(
      user.id,
      body.currentPassword,
      body.password,
    );
  }
}
