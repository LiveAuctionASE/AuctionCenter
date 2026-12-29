import { Injectable } from '@nestjs/common';
import { notFound } from '../common/errors';
import { AuctionRegistrationsRepository } from '../registrations/registrations.repository';
import { AuctionsRepository } from './auctions.repository';
import { LotsRepository } from '../lots/lots.repository';
import type { BiddingContextResponseDto } from './dto/bidding-context.dto';

@Injectable()
export class BiddingContextService {
  constructor(
    private readonly auctions: AuctionsRepository,
    private readonly lots: LotsRepository,
    private readonly registrations: AuctionRegistrationsRepository,
  ) {}

  async get(
    auctionId: string,
    bidderId: string,
  ): Promise<BiddingContextResponseDto> {
    const auction = await this.auctions.findForBiddingContext(auctionId);
    if (!auction) notFound('auction');
    const [lots, registrationStatus] = await Promise.all([
      this.lots.findBiddingContext(auctionId),
      this.registrations.findForBiddingContext(auctionId, bidderId),
    ]);
    return {
      auction: {
        id: auction.id,
        status: auction.auction_status,
        currencyCode: String(auction.currency_code).trim(),
        startsAt: this.iso(auction.starts_at),
        endsAt: this.iso(auction.ends_at),
      },
      lots: lots.map((row) => ({
        id: row.id,
        auctionId: row.auction_id,
        lotNumber: row.lot_number,
        status: row.lot_status,
        startingPrice:
          row.starting_price == null ? null : Number(row.starting_price),
        reservePrice:
          row.reserve_price == null ? null : Number(row.reserve_price),
        closingAt: this.iso(row.closing_at),
      })),
      bidderRegistrationStatus: registrationStatus,
      bidderEligible: registrationStatus === 'APPROVED',
    };
  }

  private iso(value: unknown): string | null {
    if (value == null) return null;
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string' || typeof value === 'number')
      return new Date(value).toISOString();
    return null;
  }
}
