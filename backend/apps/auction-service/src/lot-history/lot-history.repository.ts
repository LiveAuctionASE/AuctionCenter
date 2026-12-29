import { Injectable } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { DatabaseService } from '../database/database.service';
import type { LotChangeType } from '../common/enums/lot-change-type';

export type LotHistoryRow = QueryResultRow & Record<string, unknown>;

export type CreateLotHistoryRecord = {
  lotId: string;
  actorId: string;
  changeType: LotChangeType;
  oldValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  changeReason?: string | null;
};

@Injectable()
export class LotHistoryRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(
    client: PoolClient,
    record: CreateLotHistoryRecord,
  ): Promise<void> {
    await client.query(
      `
        INSERT INTO public.lot_change_history (
          lot_id, changed_by, change_type, old_values, new_values,
          change_reason, created_by, updated_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $2, $2)
      `,
      [
        record.lotId,
        record.actorId,
        record.changeType,
        record.oldValues,
        record.newValues,
        record.changeReason ?? null,
      ],
    );
  }

  async list(lotId: string, page: number, limit: number) {
    const countResult = await this.database.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM public.lot_change_history WHERE lot_id = $1`,
      [lotId],
    );
    const result = await this.database.query<LotHistoryRow>(
      `SELECT id, lot_id, changed_by, change_type, old_values, new_values,
              change_reason, changed_at, attributes
       FROM public.lot_change_history
       WHERE lot_id = $1
       ORDER BY changed_at DESC
       LIMIT $2 OFFSET $3`,
      [lotId, limit, (page - 1) * limit],
    );
    return {
      rows: result.rows,
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  }
}
