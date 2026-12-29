import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { AuctionStatus } from '../../common/enums/auction-status.enum';
import {
  PaginationDto,
  PaginationMetadataDto,
  paginationSchema,
} from '../../common/dto/pagination.dto';

const currencyCodeSchema = z
  .string()
  .regex(/^[A-Za-z]{3}$/)
  .transform((value) => value.toUpperCase());
const dateTimeSchema = z.string().datetime({ offset: true });
const attributesSchema = z.record(z.string(), z.unknown()).default({});

export class CreateAuctionDto {
  @ApiProperty({ example: 'European Antique Auction' }) title!: string;
  @ApiPropertyOptional() description = '';
  @ApiProperty({ example: 'EUR' }) currencyCode!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: string;
  @ApiProperty({ format: 'date-time' }) endsAt!: string;
  @ApiPropertyOptional() termsAndConditions?: string | null;
  @ApiPropertyOptional() termsVersion?: string | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  attributes?: Record<string, unknown>;
}

export class UpdateAuctionDto {
  @ApiPropertyOptional() title?: string;
  @ApiPropertyOptional() description?: string;
  @ApiPropertyOptional() currencyCode?: string;
  @ApiPropertyOptional({ format: 'date-time' }) startsAt?: string;
  @ApiPropertyOptional({ format: 'date-time' }) endsAt?: string;
  @ApiPropertyOptional() termsAndConditions?: string | null;
  @ApiPropertyOptional() termsVersion?: string | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  attributes?: Record<string, unknown>;
}

export class AuctionQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: Object.values(AuctionStatus) })
  status?: AuctionStatus;
  @ApiPropertyOptional() search?: string;
  @ApiPropertyOptional({ enum: ['title', 'startsAt', 'endsAt', 'createdAt'] })
  sortBy?: string;
}

export class AuctionUserDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class AuctionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() description!: string;
  @ApiProperty() currencyCode!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: string;
  @ApiProperty({ format: 'date-time' }) endsAt!: string;
  @ApiProperty({ enum: Object.values(AuctionStatus) })
  auctionStatus!: AuctionStatus;
  @ApiProperty() lotCount!: number;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) publishedAt!:
    string | null;
  @ApiPropertyOptional({ nullable: true }) termsAndConditions!: string | null;
  @ApiPropertyOptional({ nullable: true }) termsVersion!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true })
  attributes!: Record<string, unknown>;
  @ApiProperty({ format: 'uuid' }) createdBy!: string;
  @ApiProperty({ type: AuctionUserDto, nullable: true })
  createdByUser!: AuctionUserDto | null;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'uuid' }) updatedBy!: string;
  @ApiProperty({ type: AuctionUserDto, nullable: true })
  updatedByUser!: AuctionUserDto | null;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class AuctionListResponseDto {
  @ApiProperty({ type: [AuctionResponseDto] }) data!: AuctionResponseDto[];
  @ApiProperty({ type: PaginationMetadataDto })
  pagination!: PaginationMetadataDto;
}

export const createAuctionSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    description: z.string().max(20000).default(''),
    currencyCode: currencyCodeSchema,
    startsAt: dateTimeSchema,
    endsAt: dateTimeSchema,
    termsAndConditions: z.string().max(50000).nullable().optional(),
    termsVersion: z.string().trim().max(100).nullable().optional(),
    attributes: attributesSchema,
  })
  .refine((value) => new Date(value.endsAt) > new Date(value.startsAt), {
    path: ['endsAt'],
    message: 'endsAt must be after startsAt',
  });

export const updateAuctionSchema = z
  .object({
    title: z.string().trim().min(1).max(300).optional(),
    description: z.string().max(20000).optional(),
    currencyCode: currencyCodeSchema.optional(),
    startsAt: dateTimeSchema.optional(),
    endsAt: dateTimeSchema.optional(),
    termsAndConditions: z.string().max(50000).nullable().optional(),
    termsVersion: z.string().trim().max(100).nullable().optional(),
    attributes: z.record(z.string(), z.unknown()).optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required',
  );

export const auctionQuerySchema = paginationSchema.extend({
  status: z.nativeEnum(AuctionStatus).optional(),
  sortBy: z.enum(['title', 'startsAt', 'endsAt', 'createdAt']).optional(),
});

export type CreateAuctionInput = z.infer<typeof createAuctionSchema>;
export type UpdateAuctionInput = z.infer<typeof updateAuctionSchema>;
export type AuctionListQuery = z.infer<typeof auctionQuerySchema>;
