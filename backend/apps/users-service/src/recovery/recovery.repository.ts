import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService, type Queryable } from '../database/database.service';

@Injectable()
export class RecoveryRepository {
  constructor(private readonly database: DatabaseService) {}

  async replaceOutstanding(
    userId: string,
    tokenHash: string,
    ttlMs: number,
    client?: Queryable,
  ): Promise<void> {
    const runner = client ?? this.database;
    await runner.query(
      `UPDATE password_reset_tokens
       SET consumed_at = now()
       WHERE user_id = $1 AND consumed_at IS NULL`,
      [userId],
    );
    await runner.query(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + ($4::double precision * interval '1 millisecond'))`,
      [randomUUID(), userId, tokenHash, ttlMs],
    );
  }

  async consume(tokenHash: string, client: Queryable): Promise<string | null> {
    const result = await client.query<{ user_id: string }>(
      `UPDATE password_reset_tokens
       SET consumed_at = now()
       WHERE token_hash = $1
         AND consumed_at IS NULL
         AND expires_at > now()
       RETURNING user_id`,
      [tokenHash],
    );
    return result.rows[0]?.user_id ?? null;
  }

  async invalidateAll(userId: string, client?: Queryable): Promise<void> {
    const runner = client ?? this.database;
    await runner.query(
      `UPDATE password_reset_tokens
       SET consumed_at = now()
       WHERE user_id = $1 AND consumed_at IS NULL`,
      [userId],
    );
  }
}
