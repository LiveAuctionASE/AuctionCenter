import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { PoolClient, QueryResultRow } from 'pg';
import { ApiException } from '../common/api.exception';
import { DatabaseService, type Queryable } from '../database/database.service';
import {
  isRole,
  normalizeEmail,
  sortRoles,
  type AccountStatus,
  type AuthUser,
  type Role,
} from '../domain/user';

const USER_COLUMNS = `
  u.id,
  u.name,
  u.email,
  u.status,
  u.password_hash,
  COALESCE(
    ARRAY(
      SELECT ur.role
      FROM user_roles ur
      WHERE ur.user_id = u.id
      ORDER BY ur.role
    ),
    ARRAY[]::text[]
  ) AS roles
`;

type UserRow = QueryResultRow & {
  id: string;
  name: string;
  email: string;
  status: AccountStatus;
  password_hash: string;
  roles: string[] | null;
};

export type NewUser = {
  name: string;
  email: string;
  passwordHash: string;
  roles: Role[];
  status: AccountStatus;
};

export type UserProfile = Pick<AuthUser, 'id' | 'name'>;

@Injectable()
export class UsersRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(input: NewUser, client?: Queryable): Promise<AuthUser> {
    const id = randomUUID();
    const email = normalizeEmail(input.email);
    const runner = client ?? this.database;
    try {
      await runner.query(
        `INSERT INTO users (id, name, email, password_hash, status)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, input.name, email, input.passwordHash, input.status],
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiException(
          409,
          'EMAIL_TAKEN',
          'An account with this email already exists',
        );
      }
      throw error;
    }

    for (const role of input.roles) {
      await runner.query(
        'INSERT INTO user_roles (user_id, role) VALUES ($1, $2)',
        [id, role],
      );
    }

    return {
      id,
      name: input.name,
      email,
      roles: sortRoles(input.roles),
      status: input.status,
    };
  }

  async findById(id: string, client?: Queryable): Promise<AuthUser | null> {
    const row = await this.findRow('u.id = $1', [id], client);
    return row ? toUser(row) : null;
  }

  async findProfilesByIds(userIds: string[]): Promise<UserProfile[]> {
    if (userIds.length === 0) return [];
    const result = await this.database.query<Pick<UserRow, 'id' | 'name'>>(
      'SELECT id, name FROM users WHERE id = ANY($1::uuid[])',
      [userIds],
    );
    return result.rows.map(({ id, name }) => ({ id, name }));
  }

  async findByIdWithPassword(
    id: string,
    client?: Queryable,
  ): Promise<(AuthUser & { passwordHash: string }) | null> {
    const row = await this.findRow('u.id = $1', [id], client);
    if (!row) return null;
    return { ...toUser(row), passwordHash: row.password_hash };
  }

  async findByEmail(
    email: string,
    client?: Queryable,
  ): Promise<(AuthUser & { passwordHash: string }) | null> {
    const row = await this.findRow(
      'u.email = $1',
      [normalizeEmail(email)],
      client,
    );
    if (!row) return null;
    return { ...toUser(row), passwordHash: row.password_hash };
  }

  async updatePassword(
    userId: string,
    passwordHash: string,
    client: Queryable,
  ): Promise<void> {
    await client.query(
      'UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1',
      [userId, passwordHash],
    );
  }

  async updateProfile(
    userId: string,
    name: string,
    email: string,
    client: Queryable,
  ): Promise<AuthUser> {
    try {
      await client.query(
        'UPDATE users SET name = $2, email = $3, updated_at = now() WHERE id = $1',
        [userId, name, email],
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiException(
          409,
          'EMAIL_TAKEN',
          'An account with this email already exists',
        );
      }
      throw error;
    }
    const updated = await this.findById(userId, client);
    if (!updated) {
      throw new ApiException(404, 'USER_NOT_FOUND', 'Account was not found');
    }
    return updated;
  }

  async list(
    search: string | undefined,
    page: number,
    limit: number,
  ): Promise<AuthUser[]> {
    const offset = (page - 1) * limit;
    const term = search?.trim();
    const result = term
      ? await this.database.query<UserRow>(
          `SELECT ${USER_COLUMNS}
           FROM users u
           WHERE u.email LIKE $1 ESCAPE '\\' OR lower(u.name) LIKE $1 ESCAPE '\\'
           ORDER BY u.email
           LIMIT $2 OFFSET $3`,
          [`%${escapeLike(term.toLowerCase())}%`, limit, offset],
        )
      : await this.database.query<UserRow>(
          `SELECT ${USER_COLUMNS}
           FROM users u
           ORDER BY u.email
           LIMIT $1 OFFSET $2`,
          [limit, offset],
        );
    return result.rows.map((row) => toUser(row));
  }

  async countActiveAdmins(client?: Queryable): Promise<number> {
    const runner = client ?? this.database;
    const result = await runner.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM users u
       INNER JOIN user_roles r ON r.user_id = u.id AND r.role = 'admin'
       WHERE u.status = 'active'`,
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  /**
   * Locks active administrators in a stable order, then updates roles and status.
   * The caller decides whether the update would remove the last administrator.
   */
  async lockForAdminUpdate(
    userId: string,
    client: PoolClient,
  ): Promise<{
    user: AuthUser;
    otherActiveAdminCount: number;
  } | null> {
    await client.query(
      `SELECT u.id
       FROM users u
       INNER JOIN user_roles r ON r.user_id = u.id AND r.role = 'admin'
       WHERE u.status = 'active'
       ORDER BY u.id
       FOR UPDATE OF u`,
    );
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [
      userId,
    ]);
    const row = await this.findRow('u.id = $1', [userId], client);
    if (!row) return null;
    const admins = await client.query<{ id: string }>(
      `SELECT u.id
       FROM users u
       INNER JOIN user_roles r ON r.user_id = u.id AND r.role = 'admin'
       WHERE u.status = 'active'`,
    );
    const otherActiveAdminCount = admins.rows.filter(
      (admin) => admin.id !== userId,
    ).length;
    return { user: toUser(row), otherActiveAdminCount };
  }

  async replaceRolesAndStatus(
    userId: string,
    roles: Role[],
    status: AccountStatus,
    client: Queryable,
  ): Promise<AuthUser> {
    await client.query(
      'UPDATE users SET status = $2, updated_at = now() WHERE id = $1',
      [userId, status],
    );
    await client.query('DELETE FROM user_roles WHERE user_id = $1', [userId]);
    for (const role of roles) {
      await client.query(
        'INSERT INTO user_roles (user_id, role) VALUES ($1, $2)',
        [userId, role],
      );
    }
    const updated = await this.findById(userId, client);
    if (!updated) {
      throw new ApiException(404, 'USER_NOT_FOUND', 'Account was not found');
    }
    return updated;
  }

  private async findRow(
    where: string,
    params: unknown[],
    client?: Queryable,
  ): Promise<UserRow | null> {
    const runner = client ?? this.database;
    const result = await runner.query<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users u WHERE ${where}`,
      params,
    );
    return result.rows[0] ?? null;
  }
}

function toUser(row: UserRow): AuthUser {
  const roles = (row.roles ?? []).filter(isRole);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    status: row.status,
    roles: sortRoles(roles),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: string }).code === '23505'
  );
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
