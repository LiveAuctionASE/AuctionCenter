import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/auth-context';
import { InternalServiceGuard } from '../auth/internal-service.guard';
import { BiddingContextService } from './bidding-context.service';
import { BiddingContextResponseDto } from './dto/bidding-context.dto';

@ApiTags('Internal service contract')
@ApiHeader({
  name: 'x-internal-service-token',
  required: true,
  description: 'Shared internal service authentication token',
})
@UseGuards(InternalServiceGuard)
@Controller('v1/internal/auctions')
export class InternalAuctionsController {
  constructor(private readonly biddingContext: BiddingContextService) {}

  @Get(':auctionId/bidding-context')
  @Public()
  @ApiParam({ name: 'auctionId', format: 'uuid' })
  @ApiQuery({ name: 'bidderId', required: true, format: 'uuid' })
  @ApiOperation({
    summary: 'Get auction and bidder eligibility context for Bidding Service',
    description:
      'Returns auction/lot lifecycle and pricing fields plus the bidder’s registration status. This route uses the existing internal service token and never exposes another service’s tables.',
  })
  @ApiOkResponse({ type: BiddingContextResponseDto })
  get(
    @Param('auctionId', new ParseUUIDPipe()) auctionId: string,
    @Query('bidderId', new ParseUUIDPipe()) bidderId: string,
  ) {
    return this.biddingContext.get(auctionId, bidderId);
  }
}
