import { Injectable } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { AuctionStatus } from '../common/enums/auction-status.enum';
import { DatabaseService } from '../database/database.service';
import type {
  AuctionListQuery,
  CreateAuctionInput,
  UpdateAuctionInput,
} from './dto/auction.dto';

export type AuctionRow = QueryResultRow & Record<string, unknown>;
export type AuctionListResult = { rows: AuctionRow[]; total: number };

@Injectable()
export class AuctionsRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(
    input: CreateAuctionInput,
    actorId: string,
  ): Promise<AuctionRow> {
    const result = await this.database.query<AuctionRow>(
      `
        INSERT INTO public.auctions (
          title, description, currency_code, starts_at, ends_at,
          terms_and_conditions, terms_version, attributes, created_by, updated_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
        RETURNING *
      `,
      [
        input.title,
        input.description,
        input.currencyCode,
        input.startsAt,
        input.endsAt,
        input.termsAndConditions ?? null,
        input.termsVersion ?? null,
        input.attributes,
        actorId,
      ],
    );
    return result.rows[0]!;
  }

  async list(
    query: AuctionListQuery,
    includeDrafts: boolean,
  ): Promise<AuctionListResult> {
    const values: unknown[] = [];
    const conditions = [`a.status = 'active'`];
    if (!includeDrafts)
      conditions.push(
        `a.auction_status IN ('PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED')`,
      );
    if (query.status) {
      values.push(query.status);
      conditions.push(`a.auction_status = $${values.length}`);
    }
    if (query.search) {
      values.push(`%${query.search}%`);
      conditions.push(
        `(a.title ILIKE $${values.length} OR a.description ILIKE $${values.length})`,
      );
    }

    const sortColumns: Record<string, string> = {
      title: 'a.title',
      startsAt: 'a.starts_at',
      endsAt: 'a.ends_at',
      createdAt: 'a.created_at',
    };
    const sortColumn = sortColumns[query.sortBy ?? 'startsAt'] ?? 'a.starts_at';
    const where = conditions.join(' AND ');
    const countResult = await this.database.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM public.auctions a WHERE ${where}`,
      values,
    );
    const result = await this.database.query<AuctionRow>(
      `
        SELECT a.*,
               (SELECT count(*)::int
                FROM public.lots l
                WHERE l.auction_id = a.id
                  AND l.status = 'active'
                  ${includeDrafts ? '' : "AND l.lot_status IN ('PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'SOLD', 'UNSOLD')"}) AS lot_count
        FROM public.auctions a
        WHERE ${where}
        ORDER BY ${sortColumn} ${query.sortOrder === 'ASC' ? 'ASC' : 'DESC'}, a.id
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
      `,
      [...values, query.limit, (query.page - 1) * query.limit],
    );
    return {
      rows: result.rows,
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  }

  async findById(
    id: string,
    includeDrafts: boolean,
  ): Promise<AuctionRow | null> {
    const visibleLots = includeDrafts
      ? `l.status = 'active'`
      : `l.status = 'active' AND l.lot_status IN ('PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'SOLD', 'UNSOLD')`;
    const result = await this.database.query<AuctionRow>(
      `
        SELECT a.*,
               (SELECT count(*)::int FROM public.lots l WHERE l.auction_id = a.id AND ${visibleLots}) AS lot_count
        FROM public.auctions a
        WHERE a.id = $1 AND a.status = 'active'
      `,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findByIdForUpdate(
    client: PoolClient,
    id: string,
  ): Promise<AuctionRow | null> {
    const result = await client.query<AuctionRow>(
      `SELECT * FROM public.auctions WHERE id = $1 AND status = 'active' FOR UPDATE`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async update(
    client: PoolClient,
    id: string,
    input: UpdateAuctionInput,
    actorId: string,
  ): Promise<AuctionRow> {
    const columns: Record<string, string> = {
      title: 'title',
      description: 'description',
      currencyCode: 'currency_code',
      startsAt: 'starts_at',
      endsAt: 'ends_at',
      termsAndConditions: 'terms_and_conditions',
      termsVersion: 'terms_version',
      attributes: 'attributes',
    };
    const values: unknown[] = [id, actorId];
    const assignments: string[] = [];
    for (const [field, column] of Object.entries(columns)) {
      if (field in input) {
        values.push((input as Record<string, unknown>)[field] ?? null);
        assignments.push(`${column} = $${values.length}`);
      }
    }
    const result = await client.query<AuctionRow>(
      `UPDATE public.auctions
       SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP, updated_by = $2
       WHERE id = $1
       RETURNING *`,
      values,
    );
    return result.rows[0]!;
  }

  async changeStatus(
    client: PoolClient,
    id: string,
    status: AuctionStatus,
    actorId: string,
  ): Promise<AuctionRow> {
    const result = await client.query<AuctionRow>(
      `UPDATE public.auctions
       SET auction_status = $2, published_at = CASE WHEN $2 = 'PUBLISHED' THEN CURRENT_TIMESTAMP ELSE published_at END,
           updated_at = CURRENT_TIMESTAMP, updated_by = $3
       WHERE id = $1
       RETURNING *`,
      [id, status, actorId],
    );
    return result.rows[0]!;
  }

  async deactivate(
    client: PoolClient,
    id: string,
    actorId: string,
  ): Promise<void> {
    await client.query(
      `UPDATE public.auctions SET status = 'inactive', updated_at = CURRENT_TIMESTAMP, updated_by = $2 WHERE id = $1`,
      [id, actorId],
    );
  }

  async hasPublishedLot(
    client: PoolClient,
    auctionId: string,
  ): Promise<boolean> {
    const result = await client.query(
      `SELECT 1 FROM public.lots WHERE auction_id = $1 AND status = 'active' AND lot_status = 'PUBLISHED' LIMIT 1`,
      [auctionId],
    );
    return Boolean(result.rowCount);
  }

  async hasActiveDependents(
    client: PoolClient,
    auctionId: string,
  ): Promise<boolean> {
    const result = await client.query(
      `SELECT 1 FROM public.lots WHERE auction_id = $1 AND status = 'active'
       UNION ALL
       SELECT 1 FROM public.auction_registrations WHERE auction_id = $1 AND status = 'active'
       LIMIT 1`,
      [auctionId],
    );
    return Boolean(result.rowCount);
  }

  async countActiveLots(
    client: PoolClient,
    auctionId: string,
  ): Promise<number> {
    const result = await client.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM public.lots WHERE auction_id = $1 AND status = 'active'`,
      [auctionId],
    );
    return result.rows[0]?.total ?? 0;
  }

  async findForBiddingContext(auctionId: string): Promise<AuctionRow | null> {
    const result = await this.database.query<AuctionRow>(
      `SELECT id, auction_status, currency_code, starts_at, ends_at
       FROM public.auctions WHERE id = $1 AND status = 'active'`,
      [auctionId],
    );
    return result.rows[0] ?? null;
  }
}
