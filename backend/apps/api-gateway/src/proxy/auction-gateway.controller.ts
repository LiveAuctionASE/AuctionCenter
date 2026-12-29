import { All, Controller, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuctionProxyService } from './auction-proxy.service';

@ApiTags('auctions')
@Controller()
export class AuctionGatewayController {
  constructor(private readonly proxy: AuctionProxyService) {}

  @All([
    'v1/auctions',
    'v1/auctions/{*path}',
    'v1/lots',
    'v1/lots/{*path}',
    'v1/registrations',
    'v1/registrations/{*path}',
  ])
  @ApiOperation({
    summary: 'Forward Auction Service requests',
    description:
      'Forwards auction, lot, and bidder registration requests to Auction Service. Authentication and role checks are performed by Auction Service.',
  })
  forward(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response);
  }
}
