import type { RegistrationRow } from './registrations.repository';
import type { RegistrationResponseDto } from './dto/registration.dto';

function isoDate(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' || typeof value === 'number')
    return new Date(value).toISOString();
  return null;
}

export function toRegistrationResponse(
  row: RegistrationRow,
): RegistrationResponseDto {
  return {
    id: String(row.id),
    auctionId: String(row.auction_id),
    bidderId: String(row.bidder_id),
    registrationStatus:
      row.registration_status as RegistrationResponseDto['registrationStatus'],
    termsAccepted: Boolean(row.terms_accepted),
    termsVersion: row.terms_version == null ? null : String(row.terms_version),
    termsAcceptedAt: isoDate(row.terms_accepted_at),
    reviewedBy: row.reviewed_by == null ? null : String(row.reviewed_by),
    reviewedAt: isoDate(row.reviewed_at),
    rejectionReason:
      row.rejection_reason == null ? null : String(row.rejection_reason),
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
    createdAt: isoDate(row.created_at)!,
    updatedAt: isoDate(row.updated_at)!,
  };
}
