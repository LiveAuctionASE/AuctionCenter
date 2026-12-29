import { Injectable } from '@nestjs/common';
import { AuctionStatus } from '../common/enums/auction-status.enum';
import { RegistrationStatus } from '../common/enums/registration-status.enum';
import { ApiException } from '../common/api.exception';
import { conflict, mapDatabaseError, notFound } from '../common/errors';
import { paginated } from '../common/pagination';
import type { AuthUser, Role } from '../auth/auth-context';
import { DatabaseService } from '../database/database.service';
import { AuctionsRepository } from '../auctions/auctions.repository';
import { AuctionRegistrationsRepository } from './registrations.repository';
import { toRegistrationResponse } from './registration.mapper';
import type {
  CreateRegistrationInput,
  RegistrationListQuery,
  RejectRegistrationInput,
} from './dto/registration.dto';

const STAFF_ROLES: readonly Role[] = ['admin', 'auction-manager', 'cataloguer'];
const REVIEW_ROLES: readonly Role[] = ['admin', 'auction-manager'];
const WITHDRAWABLE_STATUSES = [
  RegistrationStatus.Pending,
  RegistrationStatus.Approved,
];

@Injectable()
export class RegistrationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly auctions: AuctionsRepository,
    private readonly registrations: AuctionRegistrationsRepository,
  ) {}

  async create(
    auctionId: string,
    input: CreateRegistrationInput,
    bidder: AuthUser,
  ) {
    try {
      return await this.database.transaction(async (client) => {
        const auction = await this.auctions.findByIdForUpdate(
          client,
          auctionId,
        );
        if (!auction) notFound('auction');
        if (
          auction.auction_status !== AuctionStatus.Published ||
          new Date(this.asIso(auction.starts_at)) <= new Date()
        )
          conflict(
            'Registration is closed for this auction',
            'REGISTRATION_CLOSED',
          );
        const requiresTerms = Boolean(
          String(auction.terms_and_conditions ?? '').trim(),
        );
        if (requiresTerms && !input.termsAccepted)
          throw new ApiException(
            422,
            'TERMS_REQUIRED',
            'Accept the current auction terms to register',
          );
        const row = await this.registrations.create(
          client,
          auctionId,
          bidder.id,
          input,
          auction.terms_version == null ? null : String(auction.terms_version),
        );
        return toRegistrationResponse(row);
      });
    } catch (error) {
      mapDatabaseError(error);
    }
  }

  async listForAuction(auctionId: string, query: RegistrationListQuery) {
    if (!(await this.auctions.findById(auctionId, true))) notFound('auction');
    const result = await this.registrations.listForAuction(auctionId, query);
    return paginated(
      result.rows.map(toRegistrationResponse),
      result.total,
      query.page,
      query.limit,
    );
  }

  async listMine(query: RegistrationListQuery, bidder: AuthUser) {
    const result = await this.registrations.listForBidder(bidder.id, query);
    return paginated(
      result.rows.map(toRegistrationResponse),
      result.total,
      query.page,
      query.limit,
    );
  }

  async get(id: string, actor: AuthUser) {
    const row = await this.registrations.findById(id);
    if (!row) notFound('registration');
    if (String(row.bidder_id) !== actor.id && !this.hasRole(actor, STAFF_ROLES))
      notFound('registration');
    return toRegistrationResponse(row);
  }

  async review(
    id: string,
    approve: boolean,
    actor: AuthUser,
    rejection?: RejectRegistrationInput,
  ) {
    this.requireRole(actor, REVIEW_ROLES);
    return this.database.transaction(async (client) => {
      const row = await this.registrations.findForReview(client, id);
      if (!row) notFound('registration');
      if (
        row.registration_status !== RegistrationStatus.Pending ||
        row.auction_status !== AuctionStatus.Published ||
        new Date(this.asIso(row.starts_at)) <= new Date()
      ) {
        conflict(
          'Only a pending registration for a published auction that has not started can be reviewed',
        );
      }
      const status = approve
        ? RegistrationStatus.Approved
        : RegistrationStatus.Rejected;
      return toRegistrationResponse(
        await this.registrations.review(
          client,
          id,
          status,
          actor.id,
          approve ? null : rejection!.reason,
        ),
      );
    });
  }

  async withdraw(id: string, actor: AuthUser) {
    return this.database.transaction(async (client) => {
      const row = await this.registrations.findForWithdrawal(client, id);
      if (!row) notFound('registration');
      if (String(row.bidder_id) !== actor.id) notFound('registration');
      if (
        !WITHDRAWABLE_STATUSES.includes(
          row.registration_status as RegistrationStatus,
        ) ||
        new Date(this.asIso(row.starts_at)) <= new Date()
      )
        conflict('This registration can no longer be withdrawn');
      return toRegistrationResponse(
        await this.registrations.withdraw(client, id, actor.id),
      );
    });
  }

  private hasRole(user: AuthUser, roles: readonly Role[]) {
    return roles.some((role) => user.roles.includes(role));
  }
  private requireRole(user: AuthUser, roles: readonly Role[]) {
    if (!this.hasRole(user, roles))
      throw new ApiException(
        403,
        'FORBIDDEN',
        'You do not have permission to perform this action',
      );
  }
  private asIso(value: unknown): string {
    return value instanceof Date ? value.toISOString() : String(value);
  }
}
