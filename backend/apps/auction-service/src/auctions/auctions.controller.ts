import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  OptionalAuth,
  RequireRoles,
  type AuthUser,
} from '../auth/auth-context';
import {
  auctionQuerySchema,
  createAuctionSchema,
  CreateAuctionDto,
  AuctionResponseDto,
  updateAuctionSchema,
  UpdateAuctionDto,
  type AuctionListQuery,
  type CreateAuctionInput,
  type UpdateAuctionInput,
} from './dto/auction.dto';
import { LotsService } from '../lots/lots.service';
import { lotQuerySchema, type LotListQuery } from '../lots/dto/lot.dto';
import { AuctionsService } from './auctions.service';

const STAFF = ['admin', 'auction-manager', 'cataloguer'] as const;

@ApiTags('Auctions')
@Controller('v1/auctions')
export class AuctionsController {
  constructor(
    private readonly auctions: AuctionsService,
    private readonly lots: LotsService,
  ) {}

  @Post()
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiBody({ type: CreateAuctionDto })
  @ApiResponse({
    status: 201,
    type: AuctionResponseDto,
    description: 'Created auction object, with auctionStatus DRAFT.',
  })
  @ApiOperation({
    summary: 'Create a draft auction',
    description:
      'Requires cataloguer, auction-manager, or admin. IDs and audit fields come from the validated session.',
  })
  create(
    @Body({ schema: createAuctionSchema }) body: CreateAuctionInput,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.create(body, user!);
  }

  @Get()
  @OptionalAuth()
  @ApiOperation({
    summary: 'List and search auctions',
    description:
      'Public callers see published and later lifecycle states. Staff also see drafts. Supports page, limit, status, search, sortBy and sortOrder.',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['DRAFT', 'PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'CANCELLED'],
  })
  @ApiQuery({ name: 'search', required: false, example: 'antique' })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['title', 'startsAt', 'endsAt', 'createdAt'],
  })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['ASC', 'DESC'] })
  list(
    @Query({ schema: auctionQuerySchema }) query: AuctionListQuery,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.list(query, user);
  }

  @Get(':id')
  @OptionalAuth()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Get auction details',
    description:
      'Public access is limited to auctions that have been published.',
  })
  get(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.get(id, user);
  }

  @Patch(':id')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiBody({
    type: UpdateAuctionDto,
    description:
      'At least one editable auction field. Lifecycle and audit fields are not accepted.',
  })
  @ApiOperation({
    summary: 'Update a draft auction',
    description: 'Lifecycle and audit fields cannot be changed here.',
  })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body({ schema: updateAuctionSchema }) body: UpdateAuctionInput,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.update(id, body, user!);
  }

  @Delete(':id')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Deactivate a draft auction',
    description:
      'This is a soft deactivation; published or historical auctions cannot be deleted.',
  })
  deactivate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.deactivate(id, user!);
  }

  @Post(':id/publish')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Publish an auction',
    description:
      'Requires complete terms and at least one published lot. Publication does not start the auction.',
  })
  publish(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.publish(id, user!);
  }

  @Post(':id/cancel')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel an auction that has not started',
    description: 'Started auctions cannot be cancelled through this operation.',
  })
  cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.cancel(id, user!);
  }

  @Post(':id/open')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Open a published auction during its scheduled time window',
    description: 'Published lots transition in the same transaction.',
  })
  open(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.open(id, user!);
  }

  @Post(':id/close')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Close an auction after its scheduled end',
    description:
      'Open lots become CLOSED in the same transaction; Bidding Service owns sold/unsold outcomes.',
  })
  close(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.auctions.close(id, user!);
  }

  @Get(':id/lots')
  @OptionalAuth()
  @ApiOperation({
    summary: 'List lots in an auction',
    description:
      'Public callers see published lot information; reserve prices are staff-only.',
  })
  listLots(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query({ schema: lotQuerySchema }) query: LotListQuery,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.lots.listForAuction(id, query, user);
  }
}
