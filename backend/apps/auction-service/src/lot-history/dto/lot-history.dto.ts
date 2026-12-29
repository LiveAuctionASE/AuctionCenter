import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMetadataDto } from '../../common/dto/pagination.dto';

export class LotHistoryResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) lotId!: string;
  @ApiProperty({ format: 'uuid' }) changedBy!: string;
  @ApiProperty() changeType!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  oldValues!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true })
  newValues!: Record<string, unknown>;
  @ApiPropertyOptional({ nullable: true }) changeReason!: string | null;
  @ApiProperty({ format: 'date-time' }) changedAt!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  attributes!: Record<string, unknown>;
}

export class LotHistoryListResponseDto {
  @ApiProperty({ type: [LotHistoryResponseDto] })
  data!: LotHistoryResponseDto[];
  @ApiProperty({ type: PaginationMetadataDto })
  pagination!: PaginationMetadataDto;
}
