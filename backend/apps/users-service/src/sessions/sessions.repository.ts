import { Injectable } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { DatabaseService, type Queryable } from '../database/database.service';
import {
  isRole,
  sortRoles,
  type AccountStatus,
  type AuthUser,
  type Role,
} from '../domain/user';

export type SessionRecord = {
  id: string;
  userId: string;
  isActive: boolean;
  revokedAt: Date | null;
  expiresAt: Date;
  isExpired: boolean;
  csrfToken: string;
  refreshTokenHash: string | null;
  user: AuthUser;
};

export type SessionSummary = {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  current: boolean;
};

type SessionRow = QueryResultRow & {
  id: string;
  user_id: string;
  is_active: boolean;
  revoked_at: Date | null;
  expires_at: Date;
  is_expired: boolean;
  csrf_token: string;
  refresh_token_hash: string | null;
  name: string;
  email: string;
  status: AccountStatus;
  roles: string[] | null;
};

type GuestRow = QueryResultRow & {
  id: string;
  csrf_token: string;
};

@Injectable()
export class SessionsRepository {
  constructor(private readonly database: DatabaseService) {}

  async insert(input: {
    id: string;
    userId: string;
    refreshTokenHash: string;
    deviceName: string | null;
    userAgent: string | null;
    ipAddress: string | null;
    csrfToken: string;
    ttlMs: number;
  }): Promise<void> {
    await this.database.query(
      `INSERT INTO user_sessions (
         id, user_id, refresh_token_hash, device_name, user_agent, ip_address,
         created_at, last_activity_at, expires_at, is_active, csrf_token
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         now(), now(), now() + ($7::double precision * interval '1 millisecond'),
         TRUE, $8
       )`,
      [
        input.id,
        input.userId,
        input.refreshTokenHash,
        input.deviceName,
        input.userAgent,
        input.ipAddress,
        input.ttlMs,
        input.csrfToken,
      ],
    );
  }

  async findForUser(
    sessionId: string,
    userId: string,
  ): Promise<SessionRecord | null> {
    const result = await this.database.query<SessionRow>(
      `SELECT
         s.id,
         s.user_id,
         s.is_active,
         s.revoked_at,
         s.expires_at,
         (s.expires_at <= now()) AS is_expired,
         s.csrf_token,
         s.refresh_token_hash,
         u.name,
         u.email,
         u.status,
         COALESCE(
           ARRAY(
             SELECT ur.role FROM user_roles ur WHERE ur.user_id = u.id ORDER BY ur.role
           ),
           ARRAY[]::text[]
         ) AS roles
       FROM user_sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND s.user_id = $2`,
      [sessionId, userId],
    );
    const row = result.rows[0];
    return row ? toSession(row) : null;
  }

  async findById(sessionId: string): Promise<SessionRecord | null> {
    const result = await this.database.query<SessionRow>(
      `SELECT
         s.id,
         s.user_id,
         s.is_active,
         s.revoked_at,
         s.expires_at,
         (s.expires_at <= now()) AS is_expired,
         s.csrf_token,
         s.refresh_token_hash,
         u.name,
         u.email,
         u.status,
         COALESCE(
           ARRAY(
             SELECT ur.role FROM user_roles ur WHERE ur.user_id = u.id ORDER BY ur.role
           ),
           ARRAY[]::text[]
         ) AS roles
       FROM user_sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.id = $1`,
      [sessionId],
    );
    const row = result.rows[0];
    return row ? toSession(row) : null;
  }

  async touch(sessionId: string): Promise<void> {
    await this.database.query(
      `UPDATE user_sessions
       SET last_activity_at = now()
       WHERE id = $1
         AND last_activity_at < now() - interval '1 minute'`,
      [sessionId],
    );
  }

  async revoke(
    sessionId: string,
    userId: string,
    client?: Queryable,
  ): Promise<boolean> {
    const runner = client ?? this.database;
    const result = await runner.query(
      `UPDATE user_sessions
       SET is_active = FALSE,
           revoked_at = COALESCE(revoked_at, now()),
           refresh_token_hash = NULL
       WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
      [sessionId, userId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async revokeAll(userId: string, client?: Queryable): Promise<void> {
    const runner = client ?? this.database;
    await runner.query(
      `UPDATE user_sessions
       SET is_active = FALSE,
           revoked_at = COALESCE(revoked_at, now()),
           refresh_token_hash = NULL
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId],
    );
  }

  async rotateRefresh(
    sessionId: string,
    currentHash: string,
    nextHash: string,
  ): Promise<string | null> {
    const result = await this.database.query<{ user_id: string }>(
      `UPDATE user_sessions
       SET refresh_token_hash = $3,
           last_activity_at = now()
       WHERE id = $1
         AND refresh_token_hash = $2
         AND is_active = TRUE
         AND revoked_at IS NULL
         AND expires_at > now()
       RETURNING user_id`,
      [sessionId, currentHash, nextHash],
    );
    return result.rows[0]?.user_id ?? null;
  }

  async listActive(
    userId: string,
    currentSessionId: string,
  ): Promise<SessionSummary[]> {
    const result = await this.database.query<{
      id: string;
      device_name: string | null;
      user_agent: string | null;
      ip_address: string | null;
      created_at: Date;
      last_activity_at: Date;
      expires_at: Date;
    }>(
      `SELECT id, device_name, user_agent, ip_address, created_at, last_activity_at, expires_at
       FROM user_sessions
       WHERE user_id = $1
         AND is_active = TRUE
         AND revoked_at IS NULL
         AND expires_at > now()
       ORDER BY created_at DESC`,
      [userId],
    );
    return result.rows.map((row) => ({
      id: row.id,
      deviceName: row.device_name,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      createdAt: row.created_at.toISOString(),
      lastActivityAt: row.last_activity_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
      current: row.id === currentSessionId,
    }));
  }

  async insertGuest(
    id: string,
    csrfToken: string,
    ttlMs: number,
  ): Promise<void> {
    await this.database.query(
      `INSERT INTO guest_sessions (id, csrf_token, created_at, expires_at)
       VALUES ($1, $2, now(), now() + ($3::double precision * interval '1 millisecond'))`,
      [id, csrfToken, ttlMs],
    );
  }

  async findActiveGuest(
    id: string,
  ): Promise<{ id: string; csrfToken: string } | null> {
    const result = await this.database.query<GuestRow>(
      `SELECT id, csrf_token
       FROM guest_sessions
       WHERE id = $1 AND expires_at > now()`,
      [id],
    );
    const row = result.rows[0];
    return row ? { id: row.id, csrfToken: row.csrf_token } : null;
  }

  async deleteGuest(id: string): Promise<void> {
    await this.database.query('DELETE FROM guest_sessions WHERE id = $1', [id]);
  }
}

function toSession(row: SessionRow): SessionRecord {
  const roles = sortRoles((row.roles ?? []).filter(isRole) as Role[]);
  const user: AuthUser = {
    id: row.user_id,
    name: row.name,
    email: row.email,
    roles,
    status: row.status,
  };
  return {
    id: row.id,
    userId: row.user_id,
    isActive: row.is_active,
    revokedAt: row.revoked_at,
    expiresAt: row.expires_at,
    isExpired: row.is_expired,
    csrfToken: row.csrf_token,
    refreshTokenHash: row.refresh_token_hash,
    user,
  };
}
