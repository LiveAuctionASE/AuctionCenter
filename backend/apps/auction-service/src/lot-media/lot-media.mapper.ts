import type { LotMediaRow } from './lot-media.repository';
import type { LotMediaResponseDto } from '../lots/dto/lot.dto';

export function toLotMediaResponse(row: LotMediaRow): LotMediaResponseDto {
  return {
    id: String(row.id),
    lotId: String(row.lot_id),
    mediaId: String(row.media_id),
    displayOrder: Number(row.display_order),
    isPrimary: Boolean(row.is_primary),
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(String(row.created_at)).toISOString(),
  };
}
