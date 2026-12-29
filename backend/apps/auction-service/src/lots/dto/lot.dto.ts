import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { LotStatus } from '../../common/enums/lot-status.enum';
import {
  paginationSchema,
  PaginationDto,
  PaginationMetadataDto,
} from '../../common/dto/pagination.dto';
import {
  lotMediaListSchema,
  LotMediaInputDto,
} from '../../lot-media/dto/lot-media.dto';
import type { LotMediaInput } from '../../lot-media/dto/lot-media.dto';

const uuid = z.string().uuid();
const money = z.number().finite().min(0).max(999999999999.99);
const dateTime = z.string().datetime({ offset: true });

export class CreateLotDto {
  @ApiProperty({ example: 'LOT-001' }) lotNumber!: string;
  @ApiProperty({ example: 'Antique Wooden Chair' }) title!: string;
  @ApiPropertyOptional() description = '';
  @ApiPropertyOptional() conditionReport?: string | null;
  @ApiPropertyOptional({ minimum: 0 }) estimateMin?: number | null;
  @ApiPropertyOptional({ minimum: 0 }) estimateMax?: number | null;
  @ApiPropertyOptional({ minimum: 0 }) startingPrice = 0;
  @ApiPropertyOptional({ minimum: 0 }) reservePrice?: number | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) closingAt?:
    string | null;
  @ApiPropertyOptional({
    type: () => [LotMediaInputDto],
    description:
      'Optional full media associations. Exactly one item must be primary when non-empty.',
  })
  media?: LotMediaInput[];
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Compatibility shorthand. Order follows the array and the first item becomes primary.',
  })
  mediaIds?: string[];
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  attributes?: Record<string, unknown>;
}

export class UpdateLotDto {
  @ApiPropertyOptional() lotNumber?: string;
  @ApiPropertyOptional() title?: string;
  @ApiPropertyOptional() description?: string;
  @ApiPropertyOptional() conditionReport?: string | null;
  @ApiPropertyOptional({ minimum: 0 }) estimateMin?: number | null;
  @ApiPropertyOptional({ minimum: 0 }) estimateMax?: number | null;
  @ApiPropertyOptional({ minimum: 0 }) startingPrice?: number;
  @ApiPropertyOptional({ minimum: 0 }) reservePrice?: number | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) closingAt?:
    string | null;
  @ApiPropertyOptional({
    type: () => [LotMediaInputDto],
    description:
      'When supplied, replaces the lot media list. Send [] to remove all associations.',
  })
  media?: LotMediaInput[];
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Compatibility shorthand for replacing the list with default order and primary settings.',
  })
  mediaIds?: string[];
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  attributes?: Record<string, unknown>;
}

export class LotQueryDto extends PaginationDto {
  @ApiPropertyOptional({ format: 'uuid' }) auctionId?: string;
  @ApiPropertyOptional({ enum: Object.values(LotStatus) }) status?: LotStatus;
  @ApiPropertyOptional() search?: string;
  @ApiPropertyOptional({
    enum: ['title', 'lotNumber', 'closingAt', 'createdAt'],
  })
  sortBy?: string;
}

export class LotResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) auctionId!: string;
  @ApiProperty() lotNumber!: string;
  @ApiProperty() title!: string;
  @ApiProperty() description!: string;
  @ApiPropertyOptional({ nullable: true }) conditionReport!: string | null;
  @ApiPropertyOptional({ nullable: true }) estimateMin!: number | null;
  @ApiPropertyOptional({ nullable: true }) estimateMax!: number | null;
  @ApiProperty() startingPrice!: number;
  @ApiPropertyOptional({ nullable: true }) reservePrice?: number | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) closingAt!:
    string | null;
  @ApiProperty({ format: 'date-time', nullable: true }) closesAt!:
    string | null;
  @ApiProperty({ enum: Object.values(LotStatus) }) lotStatus!: LotStatus;
  @ApiProperty({ type: 'object', additionalProperties: true })
  attributes!: Record<string, unknown>;
  @ApiProperty({ type: () => [LotMediaResponseDto] })
  media!: LotMediaResponseDto[];
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
  @ApiPropertyOptional({ format: 'uuid' }) createdBy?: string;
  @ApiPropertyOptional({ format: 'uuid' }) updatedBy?: string;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] }) status?: string;
}

export class LotMediaResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) lotId!: string;
  @ApiProperty({ format: 'uuid' }) mediaId!: string;
  @ApiProperty() displayOrder!: number;
  @ApiProperty() isPrimary!: boolean;
  @ApiProperty({ type: 'object', additionalProperties: true })
  attributes!: Record<string, unknown>;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class LotListResponseDto {
  @ApiProperty({ type: [LotResponseDto] }) data!: LotResponseDto[];
  @ApiProperty({ type: PaginationMetadataDto })
  pagination!: PaginationMetadataDto;
}

export const createLotSchema = z
  .object({
    lotNumber: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(300),
    description: z.string().max(20000).default(''),
    conditionReport: z.string().max(20000).nullable().optional(),
    estimateMin: money.nullable().optional(),
    estimateMax: money.nullable().optional(),
    startingPrice: money.default(0),
    reservePrice: money.nullable().optional(),
    closingAt: dateTime.nullable().optional(),
    media: lotMediaListSchema.optional(),
    mediaIds: z.array(uuid).max(30).optional(),
    attributes: z.record(z.string(), z.unknown()).default({}),
  })
  .refine(
    (value) =>
      value.estimateMin == null ||
      value.estimateMax == null ||
      value.estimateMin <= value.estimateMax,
    {
      path: ['estimateMax'],
      message: 'estimateMax must be at least estimateMin',
    },
  )
  .refine(
    (value) =>
      value.mediaIds == null ||
      new Set(value.mediaIds).size === value.mediaIds.length,
    { path: ['mediaIds'], message: 'mediaIds must not contain duplicates' },
  )
  .refine(
    (value) => value.media === undefined || value.mediaIds === undefined,
    { path: ['media'], message: 'Use either media or mediaIds, not both' },
  )
  .refine(
    (value) =>
      value.reservePrice == null || value.reservePrice >= value.startingPrice,
    {
      path: ['reservePrice'],
      message: 'reservePrice must be at least startingPrice',
    },
  );

export const updateLotSchema = z
  .object({
    lotNumber: z.string().trim().min(1).max(100).optional(),
    title: z.string().trim().min(1).max(300).optional(),
    description: z.string().max(20000).optional(),
    conditionReport: z.string().max(20000).nullable().optional(),
    estimateMin: money.nullable().optional(),
    estimateMax: money.nullable().optional(),
    startingPrice: money.optional(),
    reservePrice: money.nullable().optional(),
    closingAt: dateTime.nullable().optional(),
    media: lotMediaListSchema.optional(),
    mediaIds: z.array(uuid).max(30).optional(),
    attributes: z.record(z.string(), z.unknown()).optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required',
  )
  .refine(
    (value) =>
      value.estimateMin == null ||
      value.estimateMax == null ||
      value.estimateMin <= value.estimateMax,
    {
      path: ['estimateMax'],
      message: 'estimateMax must be at least estimateMin',
    },
  )
  .refine(
    (value) => value.media === undefined || value.mediaIds === undefined,
    { path: ['media'], message: 'Use either media or mediaIds, not both' },
  )
  .refine(
    (value) =>
      value.reservePrice == null ||
      value.startingPrice == null ||
      value.reservePrice >= value.startingPrice,
    {
      path: ['reservePrice'],
      message: 'reservePrice must be at least startingPrice',
    },
  );

export const lotQuerySchema = paginationSchema.extend({
  status: z.nativeEnum(LotStatus).optional(),
  sortBy: z.enum(['title', 'lotNumber', 'closingAt', 'createdAt']).optional(),
});

export type CreateLotInput = z.infer<typeof createLotSchema>;
export type UpdateLotInput = z.infer<typeof updateLotSchema>;
export type LotListQuery = z.infer<typeof lotQuerySchema>;
