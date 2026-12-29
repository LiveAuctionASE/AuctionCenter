import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { isUuid } from '../validation';

export class PaginationDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 }) page = 1;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 }) limit = 20;
  @ApiPropertyOptional({ enum: ['ASC', 'DESC'], default: 'DESC' }) sortOrder:
    'ASC' | 'DESC' = 'DESC';
}

export class PaginationMetadataDto {
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total!: number;
  @ApiProperty() totalPages!: number;
}

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
  auctionId: z.string().refine(isUuid, 'Expected a UUID').optional(),
});

export type PaginationQuery = z.infer<typeof paginationSchema>;
export type PaginatedResponse<T> = {
  data: T[];
  pagination: PaginationMetadataDto;
};
