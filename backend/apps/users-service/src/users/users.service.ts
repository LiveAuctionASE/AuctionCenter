import { Injectable, Logger } from '@nestjs/common';
import { ApiException } from '../common/api.exception';
import { DatabaseService } from '../database/database.service';
import {
  normalizeEmail,
  normalizeName,
  type AccountStatus,
  type AuthUser,
  type Role,
} from '../domain/user';
import { RecoveryRepository } from '../recovery/recovery.repository';
import { PasswordService } from '../security/password.service';
import { SessionsService } from '../sessions/sessions.service';
import { assertLastAdminPreserved } from './last-admin';
import { UsersRepository, type UserProfile } from './users.repository';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
    private readonly recovery: RecoveryRepository,
    private readonly database: DatabaseService,
  ) {}

  async registerBidder(
    name: string,
    email: string,
    password: string,
  ): Promise<AuthUser> {
    const passwordHash = await this.passwords.hash(password);
    return this.users.create({
      name: normalizeName(name),
      email: normalizeEmail(email),
      passwordHash,
      roles: ['bidder'],
      status: 'active',
    });
  }

  async authenticate(email: string, password: string): Promise<AuthUser> {
    const record = await this.users.findByEmail(email);
    if (!record) {
      await this.passwords.verifyMissing(password);
      throw new ApiException(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    }
    const matches = await this.passwords.verify(password, record.passwordHash);
    if (!matches) {
      throw new ApiException(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      );
    }
    if (record.status !== 'active') {
      throw new ApiException(401, 'ACCOUNT_DISABLED', 'Account is disabled');
    }
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      roles: record.roles,
      status: record.status,
    };
  }

  async updateProfile(
    userId: string,
    input: { name: string; email: string; currentPassword: string },
  ): Promise<AuthUser> {
    const record = await this.users.findByIdWithPassword(userId);
    if (!record) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }
    const current = record;
    const matches = await this.passwords.verify(
      input.currentPassword,
      record.passwordHash,
    );
    if (!matches) {
      throw new ApiException(
        403,
        'CURRENT_PASSWORD_INVALID',
        'Current password is incorrect',
      );
    }

    const name = normalizeName(input.name);
    const email = normalizeEmail(input.email);
    const emailChanged = email !== current.email;
    return this.database.transaction(async (client) => {
      const updated = await this.users.updateProfile(
        userId,
        name,
        email,
        client,
      );
      if (emailChanged) {
        await this.recovery.invalidateAll(userId, client);
      }
      return updated;
    });
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    nextPassword: string,
  ): Promise<void> {
    const record = await this.users.findByIdWithPassword(userId);
    if (!record) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }
    const matches = await this.passwords.verify(
      currentPassword,
      record.passwordHash,
    );
    if (!matches) {
      throw new ApiException(
        403,
        'CURRENT_PASSWORD_INVALID',
        'Current password is incorrect',
      );
    }
    const passwordHash = await this.passwords.hash(nextPassword);
    await this.database.transaction(async (client) => {
      await this.users.updatePassword(userId, passwordHash, client);
      await this.sessions.revokeAllUserSessions(userId, client);
      await this.recovery.invalidateAll(userId, client);
    });
  }

  async listAccounts(
    search: string | undefined,
    page: number,
    limit: number,
  ): Promise<AuthUser[]> {
    return this.users.list(search, page, limit);
  }

  async lookupProfiles(userIds: string[]): Promise<UserProfile[]> {
    return this.users.findProfilesByIds(userIds);
  }

  async updateAccount(
    userId: string,
    roles: Role[],
    status: AccountStatus,
  ): Promise<AuthUser> {
    const uniqueRoles = [...new Set(roles)];
    return this.database.transaction(async (client) => {
      const locked = await this.users.lockForAdminUpdate(userId, client);
      if (!locked) {
        throw new ApiException(404, 'USER_NOT_FOUND', 'Account was not found');
      }
      const willRemainActiveAdmin =
        status === 'active' && uniqueRoles.includes('admin');
      assertLastAdminPreserved({
        currentlyActiveAdmin:
          locked.user.status === 'active' &&
          locked.user.roles.includes('admin'),
        willRemainActiveAdmin,
        otherActiveAdminCount: locked.otherActiveAdminCount,
      });
      const updated = await this.users.replaceRolesAndStatus(
        userId,
        uniqueRoles,
        status,
        client,
      );
      if (status === 'disabled') {
        await this.sessions.revokeAllUserSessions(userId, client);
      }
      return updated;
    });
  }

  async bootstrapAdmin(): Promise<void> {
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '';
    const name =
      process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'LiveBid Administrator';
    const existing = await this.users.countActiveAdmins();
    if (!email || !password) {
      if (existing === 0) {
        this.logger.warn(
          'No active administrator exists. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD to seed one.',
        );
      }
      return;
    }
    if (existing > 0) return;
    if (password.length < 8) {
      throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters');
    }
    const passwordHash = await this.passwords.hash(password);
    await this.users.create({
      name: normalizeName(name),
      email: normalizeEmail(email),
      passwordHash,
      roles: ['admin'],
      status: 'active',
    });
    this.logger.log('Bootstrapped the first administrator account');
  }
}
