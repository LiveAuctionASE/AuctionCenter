import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { RegistrationStatus } from '../../common/enums/registration-status.enum';
import {
  PaginationDto,
  PaginationMetadataDto,
  paginationSchema,
} from '../../common/dto/pagination.dto';

export class CreateRegistrationDto {
  @ApiPropertyOptional() termsAccepted = false;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  attributes?: Record<string, unknown>;
}

export class RejectRegistrationDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 }) reason!: string;
}

export class RegistrationQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: Object.values(RegistrationStatus) })
  status?: RegistrationStatus;
}

export class RegistrationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) auctionId!: string;
  @ApiProperty({ format: 'uuid' }) bidderId!: string;
  @ApiProperty({ enum: Object.values(RegistrationStatus) })
  registrationStatus!: RegistrationStatus;
  @ApiProperty() termsAccepted!: boolean;
  @ApiPropertyOptional({ nullable: true }) termsVersion!: string | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  termsAcceptedAt!: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) reviewedBy!:
    string | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) reviewedAt!:
    string | null;
  @ApiPropertyOptional({ nullable: true }) rejectionReason!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true })
  attributes!: Record<string, unknown>;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class RegistrationListResponseDto {
  @ApiProperty({ type: [RegistrationResponseDto] })
  data!: RegistrationResponseDto[];
  @ApiProperty({ type: PaginationMetadataDto })
  pagination!: PaginationMetadataDto;
}

export const createRegistrationSchema = z.object({
  termsAccepted: z.boolean().default(false),
  attributes: z.record(z.string(), z.unknown()).default({}),
});

export const rejectRegistrationSchema = z.object({
  reason: z.string().trim().min(1).max(2000),
});

export const registrationQuerySchema = paginationSchema.extend({
  status: z.nativeEnum(RegistrationStatus).optional(),
});

export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
export type RejectRegistrationInput = z.infer<typeof rejectRegistrationSchema>;
export type RegistrationListQuery = z.infer<typeof registrationQuerySchema>;
