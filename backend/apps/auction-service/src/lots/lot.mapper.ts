import type { LotRow } from './lots.repository';
import type { LotResponseDto } from './dto/lot.dto';

function isoDate(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' || typeof value === 'number')
    return new Date(value).toISOString();
  return null;
}

export function toLotResponse(
  row: LotRow,
  includeReservePrice: boolean,
): LotResponseDto {
  return {
    id: String(row.id),
    auctionId: String(row.auction_id),
    lotNumber: String(row.lot_number),
    title: String(row.title),
    description: String(row.description),
    conditionReport:
      row.condition_report == null ? null : String(row.condition_report),
    estimateMin: row.estimate_min == null ? null : Number(row.estimate_min),
    estimateMax: row.estimate_max == null ? null : Number(row.estimate_max),
    startingPrice: Number(row.starting_price),
    ...(includeReservePrice
      ? {
          reservePrice:
            row.reserve_price == null ? null : Number(row.reserve_price),
        }
      : {}),
    closingAt: isoDate(row.closing_at),
    closesAt: isoDate(row.closing_at),
    lotStatus: row.lot_status as LotResponseDto['lotStatus'],
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
    media: [],
    createdAt: isoDate(row.created_at)!,
    updatedAt: isoDate(row.updated_at)!,
    ...(includeReservePrice
      ? {
          createdBy: String(row.created_by),
          updatedBy: String(row.updated_by),
          status: String(row.status),
        }
      : {}),
  };
}
