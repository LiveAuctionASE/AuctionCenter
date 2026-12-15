import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators';
import { NoStoreInterceptor } from '../auth/no-store.interceptor';
import {
  adminUpdateBodySchema,
  listAccountsQuerySchema,
  userIdParamSchema,
  type AdminUpdateBody,
  type ListAccountsQuery,
} from '../auth/dto/schemas';
import { UsersService } from './users.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseInterceptors(NoStoreInterceptor)
@Roles('admin')
@Controller('v1/admin/accounts')
export class AdminController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List accounts. Admin only.' })
  list(@Query({ schema: listAccountsQuerySchema }) query: ListAccountsQuery) {
    return this.users.listAccounts(query.search, query.page, query.limit);
  }

  @Patch(':userId')
  @ApiOperation({ summary: 'Update account roles and status. Admin only.' })
  update(
    @Param({ schema: userIdParamSchema }) params: { userId: string },
    @Body({ schema: adminUpdateBodySchema }) body: AdminUpdateBody,
  ) {
    return this.users.updateAccount(
      params.userId,
      [...body.roles],
      body.status,
    );
  }
}
