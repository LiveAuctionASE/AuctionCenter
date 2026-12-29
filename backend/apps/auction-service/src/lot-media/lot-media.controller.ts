import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  OptionalAuth,
  RequireRoles,
  type AuthUser,
} from '../auth/auth-context';
import {
  AttachLotMediaDto,
  attachLotMediaSchema,
  UpdateLotMediaDto,
  updateLotMediaSchema,
  type AttachLotMediaInput,
  type UpdateLotMediaInput,
} from './dto/lot-media.dto';
import { LotMediaService } from './lot-media.service';

const STAFF = ['admin', 'auction-manager', 'cataloguer'] as const;

@ApiTags('Lot media')
@Controller('v1/lots/:lotId/media')
export class LotMediaController {
  constructor(private readonly media: LotMediaService) {}

  @Post()
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiBody({ type: AttachLotMediaDto })
  @ApiOperation({
    summary: 'Associate uploaded media UUIDs with a lot',
    description:
      'Upload files directly to Media Service first. Auction Service accepts only UUID references and never receives file bytes.',
  })
  attach(
    @Param('lotId', new ParseUUIDPipe()) lotId: string,
    @Body({ schema: attachLotMediaSchema }) body: AttachLotMediaInput,
    @Headers('authorization') authorization: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.media.attach(lotId, body, user!, authorization);
  }

  @Get()
  @OptionalAuth()
  @ApiOperation({ summary: 'List media references attached to a lot' })
  list(
    @Param('lotId', new ParseUUIDPipe()) lotId: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.media.list(lotId, user);
  }

  @Patch(':mediaId')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiBody({ type: UpdateLotMediaDto })
  @ApiOperation({
    summary: 'Change media order or primary image',
    description: 'Only one active primary image is maintained transactionally.',
  })
  update(
    @Param('lotId', new ParseUUIDPipe()) lotId: string,
    @Param('mediaId', new ParseUUIDPipe()) mediaId: string,
    @Body({ schema: updateLotMediaSchema }) body: UpdateLotMediaInput,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.media.update(lotId, mediaId, body, user!);
  }

  @Delete(':mediaId')
  @RequireRoles(...STAFF)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Remove a media association',
    description: 'The Media Service file itself is not deleted.',
  })
  remove(
    @Param('lotId', new ParseUUIDPipe()) lotId: string,
    @Param('mediaId', new ParseUUIDPipe()) mediaId: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.media.remove(lotId, mediaId, user!);
  }
}
