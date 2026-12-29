import { Injectable } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { LotStatus } from '../common/enums/lot-status.enum';
import { DatabaseService } from '../database/database.service';
import type {
  CreateLotInput,
  LotListQuery,
  UpdateLotInput,
} from './dto/lot.dto';

export type LotRow = QueryResultRow & Record<string, unknown>;
export type LotListResult = { rows: LotRow[]; total: number };

@Injectable()
export class LotsRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(
    client: PoolClient,
    auctionId: string,
    input: CreateLotInput,
    actorId: string,
  ): Promise<LotRow> {
    const result = await client.query<LotRow>(
      `
        INSERT INTO public.lots (
          auction_id, lot_number, title, description, condition_report,
          estimate_min, estimate_max, starting_price, reserve_price,
          closing_at, attributes, created_by, updated_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
        RETURNING *
      `,
      [
        auctionId,
        input.lotNumber,
        input.title,
        input.description,
        input.conditionReport ?? null,
        input.estimateMin ?? null,
        input.estimateMax ?? null,
        input.startingPrice,
        input.reservePrice ?? null,
        input.closingAt ?? null,
        input.attributes,
        actorId,
      ],
    );
    return result.rows[0]!;
  }

  async list(
    query: LotListQuery,
    includeDrafts: boolean,
  ): Promise<LotListResult> {
    const values: unknown[] = [];
    const conditions = [`l.status = 'active'`];
    if (!includeDrafts) {
      conditions.push(
        `l.lot_status IN ('PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'SOLD', 'UNSOLD')`,
      );
      conditions.push(
        `a.auction_status IN ('PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED')`,
      );
      conditions.push(`a.status = 'active'`);
    }
    if (query.auctionId) {
      values.push(query.auctionId);
      conditions.push(`l.auction_id = $${values.length}`);
    }
    if (query.status) {
      values.push(query.status);
      conditions.push(`l.lot_status = $${values.length}`);
    }
    if (query.search) {
      values.push(`%${query.search}%`);
      conditions.push(
        `(l.title ILIKE $${values.length} OR l.description ILIKE $${values.length} OR l.lot_number ILIKE $${values.length})`,
      );
    }

    const sortColumns: Record<string, string> = {
      title: 'l.title',
      lotNumber: 'l.lot_number',
      closingAt: 'l.closing_at',
      createdAt: 'l.created_at',
    };
    const sortColumn =
      sortColumns[query.sortBy ?? 'createdAt'] ?? 'l.created_at';
    const where = conditions.join(' AND ');
    const countResult = await this.database.query<{ total: string }>(
      `SELECT count(*)::text AS total
       FROM public.lots l JOIN public.auctions a ON a.id = l.auction_id
       WHERE ${where}`,
      values,
    );
    const result = await this.database.query<LotRow>(
      `SELECT l.*
       FROM public.lots l JOIN public.auctions a ON a.id = l.auction_id
       WHERE ${where}
       ORDER BY ${sortColumn} ${query.sortOrder === 'ASC' ? 'ASC' : 'DESC'}, l.id
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, query.limit, (query.page - 1) * query.limit],
    );
    return {
      rows: result.rows,
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  }

  async findPublicDetails(id: string): Promise<LotRow | null> {
    const result = await this.database.query<LotRow>(
      `SELECT l.*, a.auction_status AS parent_auction_status
       FROM public.lots l JOIN public.auctions a ON a.id = l.auction_id
       WHERE l.id = $1 AND l.status = 'active' AND a.status = 'active'`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findById(id: string): Promise<LotRow | null> {
    const result = await this.database.query<LotRow>(
      `SELECT * FROM public.lots WHERE id = $1 AND status = 'active'`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findAnyById(id: string): Promise<LotRow | null> {
    const result = await this.database.query<LotRow>(
      `SELECT * FROM public.lots WHERE id = $1`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async findByIdForUpdate(
    client: PoolClient,
    id: string,
  ): Promise<LotRow | null> {
    const result = await client.query<LotRow>(
      `SELECT * FROM public.lots WHERE id = $1 AND status = 'active' FOR UPDATE`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async update(
    client: PoolClient,
    id: string,
    input: UpdateLotInput,
    actorId: string,
  ): Promise<LotRow> {
    const columns: Record<string, string> = {
      lotNumber: 'lot_number',
      title: 'title',
      description: 'description',
      conditionReport: 'condition_report',
      estimateMin: 'estimate_min',
      estimateMax: 'estimate_max',
      startingPrice: 'starting_price',
      reservePrice: 'reserve_price',
      closingAt: 'closing_at',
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
    const result = await client.query<LotRow>(
      `UPDATE public.lots
       SET ${assignments.length ? `${assignments.join(', ')}, ` : ''}updated_at = CURRENT_TIMESTAMP, updated_by = $2
       WHERE id = $1
       RETURNING *`,
      values,
    );
    return result.rows[0]!;
  }

  async changeStatus(
    client: PoolClient,
    id: string,
    status: LotStatus,
    actorId: string,
  ): Promise<LotRow> {
    const result = await client.query<LotRow>(
      `UPDATE public.lots
       SET lot_status = $2, updated_at = CURRENT_TIMESTAMP, updated_by = $3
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
      `UPDATE public.lots SET status = 'inactive', updated_at = CURRENT_TIMESTAMP, updated_by = $2 WHERE id = $1`,
      [id, actorId],
    );
  }

  async findPublishedForAuction(
    client: PoolClient,
    auctionId: string,
  ): Promise<LotRow[]> {
    const result = await client.query<LotRow>(
      `SELECT * FROM public.lots
       WHERE auction_id = $1 AND status = 'active' AND lot_status = 'PUBLISHED'
       FOR UPDATE`,
      [auctionId],
    );
    return result.rows;
  }

  async findClosableForAuction(
    client: PoolClient,
    auctionId: string,
  ): Promise<LotRow[]> {
    const result = await client.query<LotRow>(
      `SELECT * FROM public.lots
       WHERE auction_id = $1 AND status = 'active' AND lot_status IN ('PUBLISHED', 'OPEN', 'CLOSING')
       FOR UPDATE`,
      [auctionId],
    );
    return result.rows;
  }

  async findBiddingContext(auctionId: string): Promise<LotRow[]> {
    const result = await this.database.query<LotRow>(
      `SELECT id, auction_id, lot_number, lot_status, starting_price, reserve_price, closing_at
       FROM public.lots
       WHERE auction_id = $1 AND status = 'active' AND lot_status NOT IN ('DRAFT', 'WITHDRAWN')
       ORDER BY lot_number`,
      [auctionId],
    );
    return result.rows;
  }
}
