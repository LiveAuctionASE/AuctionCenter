import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

export class AttachLotMediaDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: 30 })
  mediaIds!: string[];
}

export class LotMediaInputDto {
  @ApiProperty({ format: 'uuid' }) mediaId!: string;
  @ApiProperty({ minimum: 0, maximum: 10000 }) displayOrder!: number;
  @ApiProperty() isPrimary!: boolean;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  attributes?: Record<string, unknown>;
}

export class UpdateLotMediaDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 10000 }) displayOrder?: number;
  @ApiPropertyOptional() isPrimary?: boolean;
}

export const attachLotMediaSchema = z
  .object({
    mediaIds: z.array(z.string().uuid()).min(1).max(30),
  })
  .refine((value) => new Set(value.mediaIds).size === value.mediaIds.length, {
    path: ['mediaIds'],
    message: 'mediaIds must not contain duplicates',
  });

export const lotMediaInputSchema = z.object({
  mediaId: z.string().uuid(),
  displayOrder: z.number().int().min(0).max(10000),
  isPrimary: z.boolean(),
  attributes: z.record(z.string(), z.unknown()).default({}),
});

export const lotMediaListSchema = z
  .array(lotMediaInputSchema)
  .max(30)
  .refine(
    (items) => new Set(items.map((item) => item.mediaId)).size === items.length,
    {
      path: ['media'],
      message: 'media must not contain duplicate mediaId values',
    },
  )
  .refine(
    (items) =>
      new Set(items.map((item) => item.displayOrder)).size === items.length,
    {
      path: ['media'],
      message: 'media displayOrder values must be unique',
    },
  )
  .refine(
    (items) =>
      items.length === 0 || items.filter((item) => item.isPrimary).length === 1,
    {
      path: ['media'],
      message: 'media must contain exactly one primary item when non-empty',
    },
  );

export const updateLotMediaSchema = z
  .object({
    displayOrder: z.number().int().min(0).max(10000).optional(),
    isPrimary: z.boolean().optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required',
  );

export type AttachLotMediaInput = z.infer<typeof attachLotMediaSchema>;
export type LotMediaInput = z.infer<typeof lotMediaInputSchema>;
export type UpdateLotMediaInput = z.infer<typeof updateLotMediaSchema>;
