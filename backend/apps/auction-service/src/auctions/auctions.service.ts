import { Injectable } from "@nestjs/common";
import { AuctionStatus } from "../common/enums/auction-status.enum";
import { LotStatus } from "../common/enums/lot-status.enum";
import { LotChangeType } from "../common/enums/lot-change-type";
import { ApiException } from "../common/api.exception";
import { conflict, mapDatabaseError, notFound } from "../common/errors";
import { paginated } from "../common/pagination";
import type { AuthUser } from "../auth/auth-context";
import { DatabaseService } from "../database/database.service";
import { LotHistoryRepository } from "../lot-history/lot-history.repository";
import { LotsRepository } from "../lots/lots.repository";
import { AuctionsRepository, type AuctionRow } from "./auctions.repository";
import { toAuctionResponse } from "./auction.mapper";
import { UsersRpcClient } from "../auth/users-rpc.client";
import type {
  AuctionListQuery,
  CreateAuctionInput,
  UpdateAuctionInput,
} from "./dto/auction.dto";

const STAFF_ROLES = ["admin", "auction-manager", "cataloguer"] as const;
const PUBLIC_AUCTION_STATUSES = [
  AuctionStatus.Published,
  AuctionStatus.Open,
  AuctionStatus.Closing,
  AuctionStatus.Closed,
];

@Injectable()
export class AuctionsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly auctions: AuctionsRepository,
    private readonly lots: LotsRepository,
    private readonly history: LotHistoryRepository,
    private readonly usersRpc: UsersRpcClient,
  ) {}

  async create(input: CreateAuctionInput, actor: AuthUser) {
    if (new Date(input.startsAt) <= new Date())
      throw new ApiException(
        422,
        "INVALID_DATES",
        "startsAt must be in the future",
      );
    try {
      const row = await this.auctions.create(input, actor.id);
      return this.mapResponse({ ...row, lot_count: 0 });
    } catch (error) {
      mapDatabaseError(error);
    }
  }

  async list(query: AuctionListQuery, user?: AuthUser) {
    const result = await this.auctions.list(query, this.isStaff(user));
    return paginated(
      await this.mapResponses(result.rows),
      result.total,
      query.page,
      query.limit,
    );
  }

  async get(id: string, user?: AuthUser) {
    const includeDrafts = this.isStaff(user);
    const row = await this.auctions.findById(id, includeDrafts);
    if (!row) notFound("auction");
    if (
      !includeDrafts &&
      !PUBLIC_AUCTION_STATUSES.includes(row.auction_status as AuctionStatus)
    )
      notFound("auction");
    return this.mapResponse(row);
  }

  async update(id: string, input: UpdateAuctionInput, actor: AuthUser) {
    const row = await this.database.transaction(async (client) => {
      const current = await this.lockAuction(client, id);
      if (current.auction_status !== AuctionStatus.Draft)
        conflict("Only draft auctions can be edited");
      const startsAt = input.startsAt ?? this.asIso(current.starts_at);
      const endsAt = input.endsAt ?? this.asIso(current.ends_at);
      if (
        new Date(startsAt) <= new Date() ||
        new Date(endsAt) <= new Date(startsAt)
      ) {
        throw new ApiException(
          422,
          "INVALID_DATES",
          "Auction dates must be valid and the start must be in the future",
        );
      }
      const row = await this.auctions.update(client, id, input, actor.id);
      return {
        ...row,
        lot_count: await this.auctions.countActiveLots(client, id),
      };
    });
    return this.mapResponse(row);
  }

  async publish(id: string, actor: AuthUser) {
    const row = await this.database.transaction(async (client) => {
      const auction = await this.lockAuction(client, id);
      if (auction.auction_status !== AuctionStatus.Draft)
        conflict("Only a draft auction can be published");
      this.validateAuctionSchedule(auction);
      if (
        !String(auction.title).trim() ||
        !String(auction.description).trim() ||
        !String(auction.terms_and_conditions ?? "").trim() ||
        !String(auction.terms_version ?? "").trim()
      ) {
        throw new ApiException(
          422,
          "INCOMPLETE_AUCTION",
          "Title, description, terms and terms version are required before publication",
        );
      }
      if (!(await this.auctions.hasPublishedLot(client, id))) {
        throw new ApiException(
          422,
          "AUCTION_HAS_NO_PUBLISHED_LOTS",
          "Publish at least one lot before publishing the auction",
        );
      }
      const updated = await this.auctions.changeStatus(
        client,
        id,
        AuctionStatus.Published,
        actor.id,
      );
      return {
        ...updated,
        lot_count: await this.auctions.countActiveLots(client, id),
      };
    });
    return this.mapResponse(row);
  }

  async cancel(id: string, actor: AuthUser) {
    const row = await this.database.transaction(async (client) => {
      const auction = await this.lockAuction(client, id);
      if (
        ![AuctionStatus.Draft, AuctionStatus.Published].includes(
          auction.auction_status as AuctionStatus,
        ) ||
        new Date(this.asIso(auction.starts_at)) <= new Date()
      ) {
        conflict("Only an auction that has not started can be cancelled");
      }
      const updated = await this.auctions.changeStatus(
        client,
        id,
        AuctionStatus.Cancelled,
        actor.id,
      );
      return {
        ...updated,
        lot_count: await this.auctions.countActiveLots(client, id),
      };
    });
    return this.mapResponse(row);
  }

  async open(id: string, actor: AuthUser) {
    const row = await this.database.transaction(async (client) => {
      const auction = await this.lockAuction(client, id);
      if (auction.auction_status !== AuctionStatus.Published)
        conflict("Only a published auction can be opened");
      const now = Date.now();
      if (
        new Date(this.asIso(auction.starts_at)).getTime() > now ||
        new Date(this.asIso(auction.ends_at)).getTime() <= now
      ) {
        conflict(
          "Auction can only be opened during its scheduled time window",
          "AUCTION_OUTSIDE_SCHEDULE",
        );
      }
      const updated = await this.auctions.changeStatus(
        client,
        id,
        AuctionStatus.Open,
        actor.id,
      );
      const publishedLots = await this.lots.findPublishedForAuction(client, id);
      for (const lot of publishedLots) {
        const nextStatus =
          new Date(this.asIso(lot.closing_at)).getTime() <= now
            ? LotStatus.Closed
            : LotStatus.Open;
        await this.lots.changeStatus(
          client,
          String(lot.id),
          nextStatus,
          actor.id,
        );
        await this.history.create(client, {
          lotId: String(lot.id),
          actorId: actor.id,
          changeType:
            nextStatus === LotStatus.Open
              ? LotChangeType.Opened
              : LotChangeType.Closed,
          oldValues: { lotStatus: LotStatus.Published },
          newValues: { lotStatus: nextStatus },
        });
      }
      return {
        ...updated,
        lot_count: await this.auctions.countActiveLots(client, id),
      };
    });
    return this.mapResponse(row);
  }

  async close(id: string, actor: AuthUser) {
    const row = await this.database.transaction(async (client) => {
      const auction = await this.lockAuction(client, id);
      if (
        ![
          AuctionStatus.Published,
          AuctionStatus.Open,
          AuctionStatus.Closing,
        ].includes(auction.auction_status as AuctionStatus)
      ) {
        conflict("Auction cannot be closed from its current status");
      }
      if (new Date(this.asIso(auction.ends_at)).getTime() > Date.now()) {
        conflict(
          "Auction cannot be closed before its scheduled end",
          "AUCTION_NOT_ENDED",
        );
      }
      const updated = await this.auctions.changeStatus(
        client,
        id,
        AuctionStatus.Closed,
        actor.id,
      );
      const openLots = await this.lots.findClosableForAuction(client, id);
      for (const lot of openLots) {
        await this.lots.changeStatus(
          client,
          String(lot.id),
          LotStatus.Closed,
          actor.id,
        );
        await this.history.create(client, {
          lotId: String(lot.id),
          actorId: actor.id,
          changeType: LotChangeType.Closed,
          oldValues: { lotStatus: lot.lot_status },
          newValues: { lotStatus: LotStatus.Closed },
        });
      }
      return {
        ...updated,
        lot_count: await this.auctions.countActiveLots(client, id),
      };
    });
    return this.mapResponse(row);
  }

  async deactivate(id: string, actor: AuthUser) {
    return this.database.transaction(async (client) => {
      const auction = await this.lockAuction(client, id);
      if (auction.auction_status !== AuctionStatus.Draft)
        conflict("Only draft auctions can be deactivated");
      if (await this.auctions.hasActiveDependents(client, id)) {
        conflict(
          "Deactivate the auction’s active lots and registrations before deactivating the auction",
          "AUCTION_HAS_RELATED_RECORDS",
        );
      }
      await this.auctions.deactivate(client, id, actor.id);
      return { id, status: "inactive" as const };
    });
  }

  private async lockAuction(
    client: import("pg").PoolClient,
    id: string,
  ): Promise<AuctionRow> {
    const auction = await this.auctions.findByIdForUpdate(client, id);
    if (!auction) notFound("auction");
    return auction;
  }

  private async mapResponse(row: AuctionRow) {
    return (await this.mapResponses([row]))[0]!;
  }

  private async mapResponses(rows: AuctionRow[]) {
    const userIds = [
      ...new Set(
        rows.flatMap((row) => [String(row.created_by), String(row.updated_by)]),
      ),
    ];
    try {
      const users = await this.usersRpc.lookupUserProfiles(userIds);
      const profiles = new Map(users.map((user) => [user.id, user]));
      return rows.map((row) => toAuctionResponse(row, profiles));
    } catch {
      return rows.map((row) => toAuctionResponse(row));
    }
  }

  private isStaff(user?: AuthUser): boolean {
    return Boolean(
      user && STAFF_ROLES.some((role) => user.roles.includes(role)),
    );
  }

  private validateAuctionSchedule(auction: AuctionRow): void {
    if (
      new Date(this.asIso(auction.starts_at)) <= new Date() ||
      new Date(this.asIso(auction.ends_at)) <=
        new Date(this.asIso(auction.starts_at))
    ) {
      throw new ApiException(
        422,
        "INVALID_DATES",
        "Auction start and end dates are not publishable",
      );
    }
  }

  private asIso(value: unknown): string {
    if (value instanceof Date) return value.toISOString();
    return String(value);
  }
}
