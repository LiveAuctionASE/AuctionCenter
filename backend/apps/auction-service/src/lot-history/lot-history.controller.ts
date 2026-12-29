import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, RequireRoles, type AuthUser } from '../auth/auth-context';
import {
  paginationSchema,
  type PaginationQuery,
} from '../common/dto/pagination.dto';
import { LotHistoryService } from './lot-history.service';
import { LotHistoryListResponseDto } from './dto/lot-history.dto';

const STAFF = ['admin', 'auction-manager', 'cataloguer'] as const;

@ApiTags('Lot history')
@ApiBearerAuth()
@RequireRoles(...STAFF)
@Controller('v1/lots/:id/history')
export class LotHistoryController {
  constructor(private readonly history: LotHistoryService) {}

  @Get()
  @ApiOkResponse({ type: LotHistoryListResponseDto })
  @ApiOperation({
    summary: 'View immutable lot change history',
    description: 'History entries cannot be edited or deleted through the API.',
  })
  list(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query({ schema: paginationSchema }) query: PaginationQuery,
    @CurrentUser() _user?: AuthUser,
  ) {
    return this.history.list(id, query.page, query.limit);
  }
}
