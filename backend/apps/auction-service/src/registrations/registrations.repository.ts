import { Injectable } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { RegistrationStatus } from '../common/enums/registration-status.enum';
import { DatabaseService } from '../database/database.service';
import type {
  RegistrationListQuery,
  CreateRegistrationInput,
} from './dto/registration.dto';

export type RegistrationRow = QueryResultRow & Record<string, unknown>;
export type RegistrationWithAuctionRow = RegistrationRow & {
  auction_status: string;
  starts_at: Date | string;
};

@Injectable()
export class AuctionRegistrationsRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(
    client: PoolClient,
    auctionId: string,
    bidderId: string,
    input: CreateRegistrationInput,
    termsVersion: string | null,
  ): Promise<RegistrationRow> {
    const result = await client.query<RegistrationRow>(
      `
        INSERT INTO public.auction_registrations (
          auction_id, bidder_id, terms_accepted, terms_version, terms_accepted_at,
          attributes, created_by, updated_by
        )
        VALUES ($1, $2, $3, $4, CASE WHEN $3 THEN CURRENT_TIMESTAMP ELSE NULL END, $5, $2, $2)
        RETURNING *
      `,
      [
        auctionId,
        bidderId,
        input.termsAccepted,
        input.termsAccepted ? termsVersion : null,
        input.attributes,
      ],
    );
    return result.rows[0]!;
  }

  async listForAuction(auctionId: string, query: RegistrationListQuery) {
    const values: unknown[] = [auctionId];
    const conditions = [`auction_id = $1`, `status = 'active'`];
    if (query.status) {
      values.push(query.status);
      conditions.push(`registration_status = $${values.length}`);
    }
    const where = conditions.join(' AND ');
    const countResult = await this.database.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM public.auction_registrations WHERE ${where}`,
      values,
    );
    const result = await this.database.query<RegistrationRow>(
      `SELECT * FROM public.auction_registrations WHERE ${where}
       ORDER BY created_at DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, query.limit, (query.page - 1) * query.limit],
    );
    return {
      rows: result.rows,
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  }

  async listForBidder(bidderId: string, query: RegistrationListQuery) {
    const countResult = await this.database.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM public.auction_registrations WHERE bidder_id = $1 AND status = 'active'`,
      [bidderId],
    );
    const result = await this.database.query<RegistrationRow>(
      `SELECT * FROM public.auction_registrations
       WHERE bidder_id = $1 AND status = 'active'
       ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [bidderId, query.limit, (query.page - 1) * query.limit],
    );
    return {
      rows: result.rows,
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  }

  async findById(id: string): Promise<RegistrationRow | null> {
    const result = await this.database.query<RegistrationRow>(
      `SELECT * FROM public.auction_registrations WHERE id = $1 AND status = 'active'`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findForReview(
    client: PoolClient,
    id: string,
  ): Promise<RegistrationWithAuctionRow | null> {
    const result = await client.query<RegistrationWithAuctionRow>(
      `SELECT r.*, a.auction_status, a.starts_at
       FROM public.auction_registrations r
       JOIN public.auctions a ON a.id = r.auction_id
       WHERE r.id = $1 AND r.status = 'active'
       FOR UPDATE OF r, a`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findForWithdrawal(
    client: PoolClient,
    id: string,
  ): Promise<RegistrationRow | null> {
    const result = await client.query<
      RegistrationRow & { starts_at: Date | string }
    >(
      `SELECT r.*, a.starts_at
       FROM public.auction_registrations r
       JOIN public.auctions a ON a.id = r.auction_id
       WHERE r.id = $1 AND r.status = 'active'
       FOR UPDATE OF r`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async review(
    client: PoolClient,
    id: string,
    status: RegistrationStatus,
    actorId: string,
    reason: string | null,
  ): Promise<RegistrationRow> {
    const result = await client.query<RegistrationRow>(
      `UPDATE public.auction_registrations
       SET registration_status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP,
           rejection_reason = $4, updated_at = CURRENT_TIMESTAMP, updated_by = $3
       WHERE id = $1
       RETURNING *`,
      [id, status, actorId, reason],
    );
    return result.rows[0]!;
  }

  async withdraw(
    client: PoolClient,
    id: string,
    actorId: string,
  ): Promise<RegistrationRow> {
    const result = await client.query<RegistrationRow>(
      `UPDATE public.auction_registrations
       SET registration_status = $2, status = 'inactive', updated_at = CURRENT_TIMESTAMP, updated_by = $3
       WHERE id = $1
       RETURNING *`,
      [id, RegistrationStatus.Withdrawn, actorId],
    );
    return result.rows[0]!;
  }

  async findForBiddingContext(
    auctionId: string,
    bidderId: string,
  ): Promise<RegistrationStatus | null> {
    const result = await this.database.query<{
      registration_status: RegistrationStatus;
    }>(
      `SELECT registration_status
       FROM public.auction_registrations
       WHERE auction_id = $1 AND bidder_id = $2 AND status = 'active'`,
      [auctionId, bidderId],
    );
    return result.rows[0]?.registration_status ?? null;
  }
}
