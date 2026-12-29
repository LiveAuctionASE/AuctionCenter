import { Injectable } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { DatabaseService } from '../database/database.service';
import type { LotMediaInput } from './dto/lot-media.dto';

export type LotMediaRow = QueryResultRow & Record<string, unknown>;

@Injectable()
export class LotMediaRepository {
  constructor(private readonly database: DatabaseService) {}

  async attach(
    client: PoolClient,
    lotId: string,
    mediaIds: string[],
    actorId: string,
    initialOrder = 0,
  ): Promise<void> {
    for (const [index, mediaId] of mediaIds.entries()) {
      await client.query(
        `INSERT INTO public.lot_media (lot_id, media_id, display_order, is_primary, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $5)`,
        [
          lotId,
          mediaId,
          initialOrder + index,
          initialOrder + index === 0,
          actorId,
        ],
      );
    }
  }

  async replace(
    client: PoolClient,
    lotId: string,
    items: LotMediaInput[],
    actorId: string,
  ): Promise<void> {
    const currentItems = await this.listForUpdate(client, lotId);
    const currentByMediaId = new Map(
      currentItems.map((item) => [String(item.media_id), item]),
    );
    const requestedIds = new Set(items.map((item) => item.mediaId));

    for (const current of currentItems) {
      if (!requestedIds.has(String(current.media_id))) {
        await this.deactivate(client, String(current.id), actorId);
      }
    }

    await client.query(
      `UPDATE public.lot_media
       SET is_primary = FALSE, updated_at = CURRENT_TIMESTAMP, updated_by = $2
       WHERE lot_id = $1 AND status = 'active' AND is_primary = TRUE`,
      [lotId, actorId],
    );

    for (const item of items) {
      const current = currentByMediaId.get(item.mediaId);
      if (current) {
        await this.update(
          client,
          String(current.id),
          item.displayOrder,
          item.isPrimary,
          actorId,
          item.attributes,
        );
      } else {
        await client.query(
          `INSERT INTO public.lot_media (
             lot_id, media_id, display_order, is_primary, attributes, created_by, updated_by
           ) VALUES ($1, $2, $3, $4, $5, $6, $6)`,
          [
            lotId,
            item.mediaId,
            item.displayOrder,
            item.isPrimary,
            item.attributes,
            actorId,
          ],
        );
      }
    }
  }

  async list(lotId: string): Promise<LotMediaRow[]> {
    const result = await this.database.query<LotMediaRow>(
      `SELECT id, lot_id, media_id, display_order, is_primary, attributes, created_at
       FROM public.lot_media
       WHERE lot_id = $1 AND status = 'active'
       ORDER BY display_order, created_at`,
      [lotId],
    );
    return result.rows;
  }

  async listForUpdate(
    client: PoolClient,
    lotId: string,
  ): Promise<LotMediaRow[]> {
    const result = await client.query<LotMediaRow>(
      `SELECT * FROM public.lot_media
       WHERE lot_id = $1 AND status = 'active'
       ORDER BY display_order, created_at
       FOR UPDATE`,
      [lotId],
    );
    return result.rows;
  }

  async findByMediaIdForUpdate(
    client: PoolClient,
    lotId: string,
    mediaId: string,
  ): Promise<LotMediaRow | null> {
    const result = await client.query<LotMediaRow>(
      `SELECT * FROM public.lot_media
       WHERE lot_id = $1 AND media_id = $2 AND status = 'active'
       FOR UPDATE`,
      [lotId, mediaId],
    );
    return result.rows[0] ?? null;
  }

  async clearPrimary(
    client: PoolClient,
    lotId: string,
    exceptId: string,
    actorId: string,
  ): Promise<void> {
    await client.query(
      `UPDATE public.lot_media
       SET is_primary = FALSE, updated_at = CURRENT_TIMESTAMP, updated_by = $3
       WHERE lot_id = $1 AND status = 'active' AND id <> $2`,
      [lotId, exceptId, actorId],
    );
  }

  async update(
    client: PoolClient,
    id: string,
    displayOrder: number | undefined,
    isPrimary: boolean | undefined,
    actorId: string,
    attributes?: Record<string, unknown>,
  ): Promise<LotMediaRow> {
    const assignments: string[] = [];
    const values: unknown[] = [id, actorId];
    if (displayOrder !== undefined) {
      values.push(displayOrder);
      assignments.push(`display_order = $${values.length}`);
    }
    if (isPrimary !== undefined) {
      values.push(isPrimary);
      assignments.push(`is_primary = $${values.length}`);
    }
    if (attributes !== undefined) {
      values.push(attributes);
      assignments.push(`attributes = $${values.length}`);
    }
    const result = await client.query<LotMediaRow>(
      `UPDATE public.lot_media SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP, updated_by = $2
       WHERE id = $1 RETURNING *`,
      values,
    );
    return result.rows[0]!;
  }

  async deactivate(
    client: PoolClient,
    id: string,
    actorId: string,
  ): Promise<void> {
    await client.query(
      `UPDATE public.lot_media
       SET status = 'inactive', is_primary = FALSE, updated_at = CURRENT_TIMESTAMP, updated_by = $2
       WHERE id = $1`,
      [id, actorId],
    );
  }

  async firstActive(
    client: PoolClient,
    lotId: string,
  ): Promise<LotMediaRow | null> {
    const result = await client.query<LotMediaRow>(
      `SELECT id, media_id FROM public.lot_media
       WHERE lot_id = $1 AND status = 'active'
       ORDER BY display_order, created_at LIMIT 1`,
      [lotId],
    );
    return result.rows[0] ?? null;
  }

  async setPrimary(
    client: PoolClient,
    id: string,
    actorId: string,
  ): Promise<void> {
    await client.query(
      `UPDATE public.lot_media SET is_primary = TRUE, updated_at = CURRENT_TIMESTAMP, updated_by = $2 WHERE id = $1`,
      [id, actorId],
    );
  }

  async countActive(client: PoolClient, lotId: string): Promise<number> {
    const result = await client.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM public.lot_media WHERE lot_id = $1 AND status = 'active'`,
      [lotId],
    );
    return result.rows[0]?.total ?? 0;
  }
}
