import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, RequireRoles, type AuthUser } from '../auth/auth-context';
import { RegistrationsService } from './registrations.service';
import {
  CreateRegistrationDto,
  createRegistrationSchema,
  RegistrationQueryDto,
  registrationQuerySchema,
  RejectRegistrationDto,
  rejectRegistrationSchema,
  type CreateRegistrationInput,
  type RegistrationListQuery,
  type RejectRegistrationInput,
} from './dto/registration.dto';

const STAFF = ['admin', 'auction-manager', 'cataloguer'] as const;
const REVIEWERS = ['admin', 'auction-manager'] as const;

@ApiTags('Registrations')
@ApiBearerAuth()
@Controller()
export class RegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Post('v1/auctions/:auctionId/registrations')
  @RequireRoles('bidder')
  @ApiParam({ name: 'auctionId', format: 'uuid' })
  @ApiBody({ type: CreateRegistrationDto })
  @ApiOperation({
    summary: 'Register the authenticated bidder for an auction',
    description: 'termsAccepted is required when the auction has terms.',
  })
  register(
    @Param('auctionId', new ParseUUIDPipe()) id: string,
    @Body({ schema: createRegistrationSchema }) body: CreateRegistrationInput,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.registrations.create(id, body, user!);
  }

  @Get('v1/auctions/:auctionId/registrations')
  @RequireRoles(...STAFF)
  @ApiParam({ name: 'auctionId', format: 'uuid' })
  @ApiQuery({ type: RegistrationQueryDto })
  @ApiOperation({
    summary: 'List auction registrations',
    description: 'Requires admin, auction-manager, or cataloguer.',
  })
  listForAuction(
    @Param('auctionId', new ParseUUIDPipe()) id: string,
    @Query({ schema: registrationQuerySchema }) query: RegistrationListQuery,
  ) {
    return this.registrations.listForAuction(id, query);
  }

  @Get('v1/registrations/me')
  @ApiQuery({ type: RegistrationQueryDto })
  @ApiOperation({ summary: 'List the authenticated user’s registrations' })
  mine(
    @Query({ schema: registrationQuerySchema }) query: RegistrationListQuery,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.registrations.listMine(query, user!);
  }

  @Get('v1/registrations/:id')
  @ApiOperation({
    summary:
      'Get a registration owned by the caller or visible to auction staff',
  })
  get(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.registrations.get(id, user!);
  }

  @Post('v1/registrations/:id/approve')
  @RequireRoles(...REVIEWERS)
  @ApiOperation({
    summary: 'Approve a pending registration',
    description: 'Records the reviewer UUID and timestamp.',
  })
  approve(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.registrations.review(id, true, user!);
  }

  @Post('v1/registrations/:id/reject')
  @RequireRoles(...REVIEWERS)
  @ApiBody({ type: RejectRegistrationDto })
  @ApiOperation({
    summary: 'Reject a pending registration',
    description: 'Requires a non-empty reason.',
  })
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body({ schema: rejectRegistrationSchema }) body: RejectRegistrationInput,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.registrations.review(id, false, user!, body);
  }

  @Post('v1/registrations/:id/withdraw')
  @ApiOperation({
    summary: 'Withdraw the caller’s own registration before the auction starts',
  })
  withdraw(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.registrations.withdraw(id, user!);
  }
}
