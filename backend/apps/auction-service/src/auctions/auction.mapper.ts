import type { AuctionRow } from './auctions.repository';
import type { AuctionResponseDto, AuctionUserDto } from './dto/auction.dto';

function isoDate(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' || typeof value === 'number')
    return new Date(value).toISOString();
  return null;
}

export function toAuctionResponse(
  row: AuctionRow,
  userProfiles: ReadonlyMap<string, AuctionUserDto> = new Map(),
): AuctionResponseDto {
  const createdBy = String(row.created_by);
  const updatedBy = String(row.updated_by);
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    currencyCode: String(row.currency_code).trim(),
    startsAt: isoDate(row.starts_at)!,
    endsAt: isoDate(row.ends_at)!,
    auctionStatus: row.auction_status as AuctionResponseDto['auctionStatus'],
    lotCount: Number(row.lot_count ?? 0),
    publishedAt: isoDate(row.published_at),
    termsAndConditions:
      row.terms_and_conditions == null
        ? null
        : String(row.terms_and_conditions),
    termsVersion: row.terms_version == null ? null : String(row.terms_version),
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
    createdBy,
    createdByUser: userProfiles.get(createdBy) ?? null,
    createdAt: isoDate(row.created_at)!,
    updatedBy,
    updatedByUser: userProfiles.get(updatedBy) ?? null,
    updatedAt: isoDate(row.updated_at)!,
  };
}

export async function toAuctionResponseWithCount(
  row: AuctionRow,
  countActiveLots: (auctionId: string) => Promise<number>,
): Promise<AuctionResponseDto> {
  return toAuctionResponse({
    ...row,
    lot_count: await countActiveLots(String(row.id)),
  });
}
