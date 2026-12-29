import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AuctionStatus } from '../../common/enums/auction-status.enum';
import { LotStatus } from '../../common/enums/lot-status.enum';
import { RegistrationStatus } from '../../common/enums/registration-status.enum';

export class BiddingContextAuctionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: Object.values(AuctionStatus) }) status!: AuctionStatus;
  @ApiProperty() currencyCode!: string;
  @ApiProperty({ format: 'date-time', nullable: true }) startsAt!:
    string | null;
  @ApiProperty({ format: 'date-time', nullable: true }) endsAt!: string | null;
}

export class BiddingContextLotDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) auctionId!: string;
  @ApiProperty() lotNumber!: string;
  @ApiProperty({ enum: Object.values(LotStatus) }) status!: LotStatus;
  @ApiPropertyOptional({ nullable: true }) startingPrice!: number | null;
  @ApiPropertyOptional({ nullable: true }) reservePrice!: number | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) closingAt!:
    string | null;
}

export class BiddingContextResponseDto {
  @ApiProperty({ type: BiddingContextAuctionDto })
  auction!: BiddingContextAuctionDto;
  @ApiProperty({ type: [BiddingContextLotDto] }) lots!: BiddingContextLotDto[];
  @ApiPropertyOptional({
    enum: Object.values(RegistrationStatus),
    nullable: true,
  })
  bidderRegistrationStatus!: RegistrationStatus | null;
  @ApiProperty() bidderEligible!: boolean;
}
