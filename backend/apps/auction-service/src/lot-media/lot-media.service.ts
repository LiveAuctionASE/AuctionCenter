import { Injectable } from '@nestjs/common';
import { AuctionStatus } from '../common/enums/auction-status.enum';
import { LotStatus } from '../common/enums/lot-status.enum';
import { LotChangeType } from '../common/enums/lot-change-type';
import { conflict, mapDatabaseError, notFound } from '../common/errors';
import type { AuthUser } from '../auth/auth-context';
import { DatabaseService } from '../database/database.service';
import { MediaServiceClient } from '../integrations/media-service.client';
import { LotHistoryRepository } from '../lot-history/lot-history.repository';
import { LotsRepository } from '../lots/lots.repository';
import { AuctionsRepository } from '../auctions/auctions.repository';
import { LotMediaRepository } from './lot-media.repository';
import { toLotMediaResponse } from './lot-media.mapper';
import type {
  AttachLotMediaInput,
  UpdateLotMediaInput,
} from './dto/lot-media.dto';

const STAFF_ROLES = ['admin', 'auction-manager', 'cataloguer'] as const;

@Injectable()
export class LotMediaService {
  constructor(
    private readonly database: DatabaseService,
    private readonly auctions: AuctionsRepository,
    private readonly lots: LotsRepository,
    private readonly media: LotMediaRepository,
    private readonly history: LotHistoryRepository,
    private readonly mediaService: MediaServiceClient,
  ) {}

  async list(lotId: string, user?: AuthUser) {
    const lot = await this.lots.findPublicDetails(lotId);
    if (!lot || lot.status !== 'active') notFound('lot');
    const isStaff = Boolean(
      user && STAFF_ROLES.some((role) => user.roles.includes(role)),
    );
    if (
      !isStaff &&
      (!['PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'SOLD', 'UNSOLD'].includes(
        String(lot.lot_status),
      ) ||
        !['PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED'].includes(
          String(lot.parent_auction_status),
        ))
    )
      notFound('lot');
    return (await this.media.list(lotId)).map(toLotMediaResponse);
  }

  async attach(
    lotId: string,
    input: AttachLotMediaInput,
    actor: AuthUser,
    authorization: string,
  ) {
    try {
      for (const mediaId of input.mediaIds)
        await this.mediaService.assertExists(mediaId, authorization);
      return await this.database.transaction(async (client) => {
        await this.lockEditableLot(client, lotId);
        const nextOrder = await this.media.countActive(client, lotId);
        await this.media.attach(
          client,
          lotId,
          input.mediaIds,
          actor.id,
          nextOrder,
        );
        if (input.mediaIds.length)
          await this.history.create(client, {
            lotId,
            actorId: actor.id,
            changeType: LotChangeType.MediaAttached,
            oldValues: {},
            newValues: { mediaIds: input.mediaIds },
          });
        return (await this.media.listForUpdate(client, lotId)).map(
          toLotMediaResponse,
        );
      });
    } catch (error) {
      mapDatabaseError(error);
    }
  }

  async update(
    lotId: string,
    mediaId: string,
    input: UpdateLotMediaInput,
    actor: AuthUser,
  ) {
    return this.database.transaction(async (client) => {
      await this.lockEditableLot(client, lotId);
      const currentItems = await this.media.listForUpdate(client, lotId);
      const row = currentItems.find((item) => item.media_id === mediaId);
      if (!row) notFound('lot media');
      const previousPrimary = currentItems.find((item) => item.is_primary);
      if (input.isPrimary === true)
        await this.media.clearPrimary(client, lotId, String(row.id), actor.id);
      const updated = await this.media.update(
        client,
        String(row.id),
        input.displayOrder,
        input.isPrimary,
        actor.id,
      );
      const oldValues: Record<string, unknown> = { mediaId: row.media_id };
      const newValues: Record<string, unknown> = { mediaId };
      if (input.displayOrder !== undefined) {
        oldValues.displayOrder = row.display_order;
        newValues.displayOrder = input.displayOrder;
      }
      if (input.isPrimary !== undefined) {
        oldValues.isPrimary = row.is_primary;
        oldValues.previousPrimaryMediaId = previousPrimary?.media_id ?? null;
        newValues.isPrimary = input.isPrimary;
        newValues.primaryMediaId = input.isPrimary ? mediaId : null;
      }
      await this.history.create(client, {
        lotId,
        actorId: actor.id,
        changeType: LotChangeType.MediaUpdated,
        oldValues,
        newValues,
      });
      return toLotMediaResponse(updated);
    });
  }

  async remove(lotId: string, mediaId: string, actor: AuthUser) {
    return this.database.transaction(async (client) => {
      await this.lockEditableLot(client, lotId);
      const target = await this.media.findByMediaIdForUpdate(
        client,
        lotId,
        mediaId,
      );
      if (!target) notFound('lot media');
      const remaining = await this.media.listForUpdate(client, lotId);
      await this.media.deactivate(client, String(target.id), actor.id);
      if (target.is_primary) {
        const first = remaining
          .filter((item) => item.id !== target.id)
          .sort((a, b) => Number(a.display_order) - Number(b.display_order))[0];
        if (first)
          await this.media.setPrimary(client, String(first.id), actor.id);
      }
      const primaryAfter = target.is_primary
        ? (remaining.find((item) => item.id !== target.id)?.media_id ?? null)
        : (remaining.find((item) => item.id !== target.id && item.is_primary)
            ?.media_id ?? null);
      await this.history.create(client, {
        lotId,
        actorId: actor.id,
        changeType: LotChangeType.MediaRemoved,
        oldValues: {
          mediaId,
          displayOrder: target.display_order,
          wasPrimary: target.is_primary,
        },
        newValues: { primaryMediaId: primaryAfter },
      });
      return (await this.media.listForUpdate(client, lotId)).map(
        toLotMediaResponse,
      );
    });
  }

  private async lockEditableLot(
    client: import('pg').PoolClient,
    lotId: string,
  ) {
    const lot = await this.lots.findByIdForUpdate(client, lotId);
    if (!lot) notFound('lot');
    const auction = await this.auctions.findByIdForUpdate(
      client,
      String(lot.auction_id),
    );
    if (!auction) notFound('auction');
    if (
      auction.auction_status !== AuctionStatus.Draft ||
      lot.lot_status !== LotStatus.Draft
    )
      conflict('Media cannot be changed after lot or auction publication');
    return lot;
  }
}
