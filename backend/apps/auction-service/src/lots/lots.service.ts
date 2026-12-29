import { Injectable } from '@nestjs/common';
import { AuctionStatus } from '../common/enums/auction-status.enum';
import { LotStatus } from '../common/enums/lot-status.enum';
import { LotChangeType } from '../common/enums/lot-change-type';
import { ApiException } from '../common/api.exception';
import { conflict, mapDatabaseError, notFound } from '../common/errors';
import { paginated } from '../common/pagination';
import type { AuthUser } from '../auth/auth-context';
import { DatabaseService } from '../database/database.service';
import { MediaServiceClient } from '../integrations/media-service.client';
import { LotHistoryRepository } from '../lot-history/lot-history.repository';
import {
  LotMediaRepository,
  type LotMediaRow,
} from '../lot-media/lot-media.repository';
import type { LotMediaInput } from '../lot-media/dto/lot-media.dto';
import { toLotMediaResponse } from '../lot-media/lot-media.mapper';
import {
  AuctionsRepository,
  type AuctionRow,
} from '../auctions/auctions.repository';
import { toLotResponse } from './lot.mapper';
import { LotsRepository, type LotRow } from './lots.repository';
import type {
  CreateLotInput,
  LotListQuery,
  UpdateLotInput,
} from './dto/lot.dto';

const STAFF_ROLES = ['admin', 'auction-manager', 'cataloguer'] as const;
const PUBLIC_AUCTION_STATUSES = [
  AuctionStatus.Published,
  AuctionStatus.Open,
  AuctionStatus.Closing,
  AuctionStatus.Closed,
];
const PUBLIC_LOT_STATUSES = [
  LotStatus.Published,
  LotStatus.Open,
  LotStatus.Closing,
  LotStatus.Closed,
  LotStatus.Sold,
  LotStatus.Unsold,
];

@Injectable()
export class LotsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly auctions: AuctionsRepository,
    private readonly lots: LotsRepository,
    private readonly media: LotMediaRepository,
    private readonly history: LotHistoryRepository,
    private readonly mediaService: MediaServiceClient,
  ) {}

  async create(
    auctionId: string,
    input: CreateLotInput,
    actor: AuthUser,
    authorization: string,
  ) {
    try {
      const mediaItems = mediaItemsFromInput(input);
      for (const item of mediaItems ?? [])
        await this.mediaService.assertExists(item.mediaId, authorization);
      return await this.database.transaction(async (client) => {
        const auction = await this.lockAuction(client, auctionId);
        if (auction.auction_status !== AuctionStatus.Draft)
          conflict('Lots can only be created while the auction is a draft');
        const closingAt = input.closingAt ?? this.asIso(auction.ends_at);
        this.validateClosingTime(closingAt, auction);
        const row = await this.lots.create(
          client,
          auctionId,
          { ...input, closingAt },
          actor.id,
        );
        if (mediaItems !== undefined) {
          await this.media.replace(
            client,
            String(row.id),
            mediaItems,
            actor.id,
          );
        }
        await this.history.create(client, {
          lotId: String(row.id),
          actorId: actor.id,
          changeType: LotChangeType.Created,
          oldValues: {},
          newValues: {
            lotNumber: input.lotNumber,
            title: input.title,
            startingPrice: input.startingPrice,
            reservePrice: input.reservePrice ?? null,
            estimateMin: input.estimateMin ?? null,
            estimateMax: input.estimateMax ?? null,
            mediaIds: (mediaItems ?? []).map((item) => item.mediaId),
            media: mediaItems ?? [],
          },
        });
        return this.response(
          row,
          true,
          await this.media.listForUpdate(client, String(row.id)),
        );
      });
    } catch (error) {
      mapDatabaseError(error);
    }
  }

  async list(query: LotListQuery, user?: AuthUser) {
    const result = await this.lots.list(query, this.isStaff(user));
    return paginated(
      result.rows.map((row) => toLotResponse(row, this.isStaff(user))),
      result.total,
      query.page,
      query.limit,
    );
  }

  async listForAuction(
    auctionId: string,
    query: LotListQuery,
    user?: AuthUser,
  ) {
    const auction = await this.auctions.findById(auctionId, this.isStaff(user));
    if (
      !auction ||
      (!this.isStaff(user) &&
        !PUBLIC_AUCTION_STATUSES.includes(
          auction.auction_status as AuctionStatus,
        ))
    )
      notFound('auction');
    return this.list({ ...query, auctionId }, user);
  }

  async get(id: string, user?: AuthUser) {
    const row = await this.lots.findPublicDetails(id);
    if (!row) notFound('lot');
    const isStaff = this.isStaff(user);
    if (
      !isStaff &&
      (!PUBLIC_LOT_STATUSES.includes(row.lot_status as LotStatus) ||
        !PUBLIC_AUCTION_STATUSES.includes(
          row.parent_auction_status as AuctionStatus,
        ))
    )
      notFound('lot');
    const response = toLotResponse(row, isStaff);
    response.media = (await this.media.list(id)).map(toLotMediaResponse);
    return response;
  }

  async update(
    id: string,
    input: UpdateLotInput,
    actor: AuthUser,
    authorization: string,
  ) {
    try {
      const mediaItems = mediaItemsFromInput(input);
      if (mediaItems !== undefined) {
        const existingIds = new Set(
          (await this.media.list(id)).map((item) => String(item.media_id)),
        );
        for (const item of mediaItems) {
          if (!existingIds.has(item.mediaId))
            await this.mediaService.assertExists(item.mediaId, authorization);
        }
      }
      return await this.database.transaction(async (client) => {
        const row = await this.lockLot(client, id);
        const currentMedia =
          mediaItems === undefined
            ? []
            : await this.media.listForUpdate(client, id);
        const auction = await this.lockAuction(client, String(row.auction_id));
        if (
          auction.auction_status !== AuctionStatus.Draft ||
          ![LotStatus.Draft, LotStatus.Published].includes(
            row.lot_status as LotStatus,
          )
        )
          conflict('This lot can no longer be edited');
        if (mediaItems !== undefined && row.lot_status !== LotStatus.Draft)
          conflict('Media cannot be changed after lot publication');
        this.validateClosingTime(
          input.closingAt ?? this.asIso(row.closing_at),
          auction,
        );
        const estimateMin =
          input.estimateMin === undefined
            ? this.numberOrNull(row.estimate_min)
            : input.estimateMin;
        const estimateMax =
          input.estimateMax === undefined
            ? this.numberOrNull(row.estimate_max)
            : input.estimateMax;
        const startingPrice = input.startingPrice ?? Number(row.starting_price);
        const reservePrice =
          input.reservePrice === undefined
            ? this.numberOrNull(row.reserve_price)
            : input.reservePrice;
        if (
          estimateMin !== null &&
          estimateMax !== null &&
          estimateMin > estimateMax
        )
          throw new ApiException(
            422,
            'INVALID_ESTIMATES',
            'estimateMin must not exceed estimateMax',
          );
        if (reservePrice !== null && reservePrice < startingPrice)
          throw new ApiException(
            422,
            'INVALID_RESERVE',
            'reservePrice must be at least startingPrice',
          );
        const oldValues: Record<string, unknown> = {};
        const newValues: Record<string, unknown> = {};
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
        for (const key of Object.keys(columns)) {
          if (key in input) {
            const prior = row[columns[key]!];
            const normalizedPrior =
              prior instanceof Date ? prior.toISOString() : prior;
            const next = (input as Record<string, unknown>)[key] ?? null;
            if (JSON.stringify(normalizedPrior) !== JSON.stringify(next)) {
              oldValues[key] = normalizedPrior;
              newValues[key] = next;
            }
          }
        }
        if (mediaItems !== undefined) {
          oldValues.media = currentMedia.map(mediaHistoryValue);
          newValues.media = mediaItems;
        }
        const updated = await this.lots.update(client, id, input, actor.id);
        if (mediaItems !== undefined) {
          await this.media.replace(client, id, mediaItems, actor.id);
        }
        if (Object.keys(newValues).length)
          await this.history.create(client, {
            lotId: id,
            actorId: actor.id,
            changeType: LotChangeType.Updated,
            oldValues,
            newValues,
          });
        return this.response(
          updated,
          true,
          await this.media.listForUpdate(client, id),
        );
      });
    } catch (error) {
      mapDatabaseError(error);
    }
  }

  async publish(id: string, actor: AuthUser) {
    return this.database.transaction(async (client) => {
      const row = await this.lockLot(client, id);
      const auction = await this.lockAuction(client, String(row.auction_id));
      if (
        auction.auction_status !== AuctionStatus.Draft ||
        row.lot_status !== LotStatus.Draft
      )
        conflict(
          'Lot can only be published while both lot and auction are drafts',
        );
      if (
        !String(row.description).trim() ||
        !String(row.condition_report ?? '').trim()
      )
        throw new ApiException(
          422,
          'INCOMPLETE_LOT',
          'Description and condition report are required before publication',
        );
      if (Number(row.estimate_min) > Number(row.estimate_max))
        throw new ApiException(
          422,
          'INVALID_ESTIMATES',
          'Minimum estimate cannot exceed maximum estimate',
        );
      if (row.closing_at == null)
        throw new ApiException(
          422,
          'INVALID_CLOSING_TIME',
          'A lot closing time is required',
        );
      const updated = await this.lots.changeStatus(
        client,
        id,
        LotStatus.Published,
        actor.id,
      );
      await this.history.create(client, {
        lotId: id,
        actorId: actor.id,
        changeType: LotChangeType.Published,
        oldValues: { lotStatus: LotStatus.Draft },
        newValues: { lotStatus: LotStatus.Published },
      });
      return this.response(
        updated,
        true,
        await this.media.listForUpdate(client, id),
      );
    });
  }

  async withdraw(id: string, actor: AuthUser) {
    return this.database.transaction(async (client) => {
      const row = await this.lockLot(client, id);
      const auction = await this.lockAuction(client, String(row.auction_id));
      if (
        auction.auction_status !== AuctionStatus.Draft ||
        ![LotStatus.Draft, LotStatus.Published].includes(
          row.lot_status as LotStatus,
        )
      )
        conflict('Only an unstarted lot in a draft auction can be withdrawn');
      const updated = await this.lots.changeStatus(
        client,
        id,
        LotStatus.Withdrawn,
        actor.id,
      );
      await this.history.create(client, {
        lotId: id,
        actorId: actor.id,
        changeType: LotChangeType.Withdrawn,
        oldValues: { lotStatus: row.lot_status },
        newValues: { lotStatus: LotStatus.Withdrawn },
      });
      return this.response(updated, true, []);
    });
  }

  async deactivate(id: string, actor: AuthUser) {
    return this.database.transaction(async (client) => {
      const row = await this.lockLot(client, id);
      if (row.lot_status !== LotStatus.Draft)
        conflict('Only draft lots can be deactivated');
      await this.history.create(client, {
        lotId: id,
        actorId: actor.id,
        changeType: LotChangeType.Deactivated,
        oldValues: { status: 'active', lotStatus: row.lot_status },
        newValues: { status: 'inactive' },
      });
      await this.lots.deactivate(client, id, actor.id);
      return { id, status: 'inactive' as const };
    });
  }

  private async lockAuction(
    client: import('pg').PoolClient,
    id: string,
  ): Promise<AuctionRow> {
    const row = await this.auctions.findByIdForUpdate(client, id);
    if (!row) notFound('auction');
    return row;
  }

  private async lockLot(
    client: import('pg').PoolClient,
    id: string,
  ): Promise<LotRow> {
    const row = await this.lots.findByIdForUpdate(client, id);
    if (!row) notFound('lot');
    return row;
  }

  private response(row: LotRow, staff: boolean, media: LotMediaRow[]) {
    const response = toLotResponse(row, staff);
    response.media = media.map(toLotMediaResponse);
    return response;
  }

  private isStaff(user?: AuthUser): boolean {
    return Boolean(
      user && STAFF_ROLES.some((role) => user.roles.includes(role)),
    );
  }
  private asIso(value: unknown): string {
    return value instanceof Date ? value.toISOString() : String(value);
  }
  private numberOrNull(value: unknown): number | null {
    return value == null ? null : Number(value);
  }

  private validateClosingTime(
    closingAt: string | null | undefined,
    auction: AuctionRow,
  ): void {
    if (
      !closingAt ||
      new Date(closingAt) <= new Date(this.asIso(auction.starts_at)) ||
      new Date(closingAt) > new Date(this.asIso(auction.ends_at))
    ) {
      throw new ApiException(
        422,
        'INVALID_CLOSING_TIME',
        'Lot closing time must be after the auction start and no later than its end',
      );
    }
  }
}

type MediaListPayload = {
  media?: LotMediaInput[];
  mediaIds?: string[];
};

function mediaItemsFromInput(
  input: MediaListPayload,
): LotMediaInput[] | undefined {
  if (input.media !== undefined) return input.media;
  if (input.mediaIds === undefined) return undefined;
  return input.mediaIds.map((mediaId, displayOrder) => ({
    mediaId,
    displayOrder,
    isPrimary: displayOrder === 0,
    attributes: {},
  }));
}

function mediaHistoryValue(row: LotMediaRow): LotMediaInput {
  return {
    mediaId: String(row.media_id),
    displayOrder: Number(row.display_order),
    isPrimary: Boolean(row.is_primary),
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
  };
}
