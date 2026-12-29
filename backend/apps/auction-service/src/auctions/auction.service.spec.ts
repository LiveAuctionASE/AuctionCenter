import { ApiException } from '../common/api.exception';
import type { AuthUser } from '../auth/auth-context';
import type { DatabaseService } from '../database/database.service';
import type { LotHistoryRepository } from '../lot-history/lot-history.repository';
import type { LotsRepository } from '../lots/lots.repository';
import type { AuctionsRepository } from './auctions.repository';
import { AuctionsService } from './auctions.service';
import { LotsService } from '../lots/lots.service';
import type { LotMediaRepository } from '../lot-media/lot-media.repository';
import type { MediaServiceClient } from '../integrations/media-service.client';
import { BiddingContextService } from './bidding-context.service';
import type { AuctionRegistrationsRepository } from '../registrations/registrations.repository';
import { createLotSchema } from '../lots/dto/lot.dto';

const actor: AuthUser = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Auction Manager',
  email: 'manager@example.test',
  roles: ['auction-manager'],
  status: 'active',
};
const auction = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  title: 'Antique Auction',
  description: 'Antiques',
  currency_code: 'EUR',
  starts_at: '2037-01-15T10:00:00.000Z',
  ends_at: '2037-01-15T18:00:00.000Z',
  auction_status: 'DRAFT',
  published_at: null,
  terms_and_conditions: 'Terms',
  terms_version: '1.0',
  attributes: {},
  created_at: '2036-12-01T10:00:00.000Z',
  created_by: actor.id,
  updated_at: '2036-12-01T10:00:00.000Z',
  updated_by: actor.id,
  status: 'active',
};
const lot = {
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  auction_id: auction.id,
  lot_number: 'LOT-001',
  title: 'Chair',
  description: 'Antique chair',
  condition_report: 'Good',
  estimate_min: '100.00',
  estimate_max: '200.00',
  starting_price: '80.00',
  reserve_price: '120.00',
  closing_at: auction.ends_at,
  lot_status: 'DRAFT',
  attributes: {},
  created_at: auction.created_at,
  created_by: actor.id,
  updated_at: auction.updated_at,
  updated_by: actor.id,
  status: 'active',
};

describe('Auction feature services', () => {
  let database: { query: jest.Mock; transaction: jest.Mock };
  let auctions: Record<string, jest.Mock>;
  let lots: Record<string, jest.Mock>;
  let history: Record<string, jest.Mock>;
  let usersRpc: { lookupUserProfiles: jest.Mock };
  let service: AuctionsService;

  beforeEach(() => {
    database = { query: jest.fn(), transaction: jest.fn() };
    auctions = {
      create: jest.fn(),
      list: jest.fn(),
      findById: jest.fn(),
      findByIdForUpdate: jest.fn(),
      update: jest.fn(),
      changeStatus: jest.fn(),
      deactivate: jest.fn(),
      hasPublishedLot: jest.fn(),
      hasActiveDependents: jest.fn(),
      countActiveLots: jest.fn(),
      findForBiddingContext: jest.fn(),
    };
    lots = {
      create: jest.fn(),
      list: jest.fn(),
      findPublicDetails: jest.fn(),
      findById: jest.fn(),
      findByIdForUpdate: jest.fn(),
      update: jest.fn(),
      changeStatus: jest.fn(),
      deactivate: jest.fn(),
      findPublishedForAuction: jest.fn(),
      findClosableForAuction: jest.fn(),
      findBiddingContext: jest.fn(),
    };
    history = { create: jest.fn(), list: jest.fn() };
    usersRpc = {
      lookupUserProfiles: jest
        .fn()
        .mockResolvedValue([{ id: actor.id, name: actor.name }]),
    };
    service = new AuctionsService(
      database as unknown as DatabaseService,
      auctions as unknown as AuctionsRepository,
      lots as unknown as LotsRepository,
      history as unknown as LotHistoryRepository,
      usersRpc as never,
    );
  });

  it('creates a draft auction and takes the audit actor from the authenticated user', async () => {
    auctions.create.mockResolvedValue(auction);
    const body = {
      title: 'Antique Auction',
      currencyCode: 'EUR',
      startsAt: '2037-01-15T10:00:00.000Z',
      endsAt: '2037-01-15T18:00:00.000Z',
      description: 'Antiques',
      termsAndConditions: 'Terms',
      termsVersion: '1.0',
      attributes: {},
    };
    const created = await service.create(body, actor);
    expect(created.auctionStatus).toBe('DRAFT');
    expect(auctions.create).toHaveBeenCalledWith(body, actor.id);
  });

  it('publishes a complete draft only after it has a published lot', async () => {
    auctions.findByIdForUpdate.mockResolvedValue(auction);
    auctions.hasPublishedLot.mockResolvedValue(true);
    auctions.changeStatus.mockResolvedValue({
      ...auction,
      auction_status: 'PUBLISHED',
      published_at: '2037-01-01T00:00:00.000Z',
    });
    auctions.countActiveLots.mockResolvedValue(1);
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    const published = await service.publish(auction.id, actor);
    expect(published.auctionStatus).toBe('PUBLISHED');
    expect(auctions.hasPublishedLot).toHaveBeenCalled();
  });

  it('rejects publishing when no publishable lot exists', async () => {
    auctions.findByIdForUpdate.mockResolvedValue(auction);
    auctions.hasPublishedLot.mockResolvedValue(false);
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    await expect(service.publish(auction.id, actor)).rejects.toMatchObject({
      response: { code: 'AUCTION_HAS_NO_PUBLISHED_LOTS' },
    });
    expect(auctions.changeStatus).not.toHaveBeenCalled();
  });

  it('rejects an invalid auction lifecycle transition', async () => {
    auctions.findByIdForUpdate.mockResolvedValue({
      ...auction,
      auction_status: 'CANCELLED',
    });
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    await expect(service.publish(auction.id, actor)).rejects.toBeInstanceOf(
      ApiException,
    );
    expect(auctions.hasPublishedLot).not.toHaveBeenCalled();
  });

  it('opens a published auction and its lots transactionally during the schedule', async () => {
    const activeAuction = {
      ...auction,
      auction_status: 'PUBLISHED',
      starts_at: '2020-01-15T10:00:00.000Z',
      ends_at: '2099-01-15T18:00:00.000Z',
    };
    auctions.findByIdForUpdate.mockResolvedValue(activeAuction);
    auctions.changeStatus.mockResolvedValue({
      ...activeAuction,
      auction_status: 'OPEN',
    });
    auctions.countActiveLots.mockResolvedValue(1);
    lots.findPublishedForAuction.mockResolvedValue([
      { ...lot, lot_status: 'PUBLISHED', closing_at: activeAuction.ends_at },
    ]);
    lots.changeStatus.mockResolvedValue({ ...lot, lot_status: 'OPEN' });
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    const opened = await service.open(auction.id, actor);
    expect(opened.auctionStatus).toBe('OPEN');
    expect(lots.changeStatus).toHaveBeenCalledWith(
      {},
      lot.id,
      'OPEN',
      actor.id,
    );
    expect(history.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ changeType: 'LOT_OPENED' }),
    );
  });

  it('rejects closing an auction before its scheduled end', async () => {
    auctions.findByIdForUpdate.mockResolvedValue({
      ...auction,
      auction_status: 'OPEN',
      ends_at: '2099-01-15T18:00:00.000Z',
    });
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    await expect(service.close(auction.id, actor)).rejects.toMatchObject({
      response: { code: 'AUCTION_NOT_ENDED' },
    });
  });

  it('creates a lot and its history entry in the same transaction', async () => {
    const media = {
      replace: jest.fn().mockResolvedValue(undefined),
      listForUpdate: jest.fn().mockResolvedValue([]),
    };
    const mediaService = { assertExists: jest.fn() };
    const lotService = new LotsService(
      database as unknown as DatabaseService,
      auctions as unknown as AuctionsRepository,
      lots as unknown as LotsRepository,
      media as unknown as LotMediaRepository,
      history as unknown as LotHistoryRepository,
      mediaService as unknown as MediaServiceClient,
    );
    auctions.findByIdForUpdate.mockResolvedValue(auction);
    lots.create.mockResolvedValue(lot);
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    const created = await lotService.create(
      auction.id,
      {
        lotNumber: 'LOT-001',
        title: 'Chair',
        description: 'Antique chair',
        conditionReport: 'Good',
        estimateMin: 100,
        estimateMax: 200,
        startingPrice: 80,
        reservePrice: 120,
        closingAt: auction.ends_at,
        mediaIds: [],
        attributes: {},
      },
      actor,
      'Bearer token',
    );
    expect(created.lotStatus).toBe('DRAFT');
    expect(media.replace).toHaveBeenCalledWith({}, lot.id, [], actor.id);
    expect(history.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ changeType: 'LOT_CREATED' }),
    );
  });

  it('publishes a complete lot through a validated transaction', async () => {
    const media = { listForUpdate: jest.fn().mockResolvedValue([]) };
    const lotService = new LotsService(
      database as unknown as DatabaseService,
      auctions as unknown as AuctionsRepository,
      lots as unknown as LotsRepository,
      media as unknown as LotMediaRepository,
      history as unknown as LotHistoryRepository,
      {} as MediaServiceClient,
    );
    lots.findByIdForUpdate.mockResolvedValue(lot);
    auctions.findByIdForUpdate.mockResolvedValue(auction);
    lots.changeStatus.mockResolvedValue({ ...lot, lot_status: 'PUBLISHED' });
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    const published = await lotService.publish(lot.id, actor);
    expect(published.lotStatus).toBe('PUBLISHED');
    expect(history.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ changeType: 'LOT_PUBLISHED' }),
    );
  });

  it('does not attach a media UUID when Media Service cannot validate it', async () => {
    const mediaService = {
      assertExists: jest
        .fn()
        .mockRejectedValue(
          new ApiException(
            503,
            'MEDIA_VALIDATION_UNAVAILABLE',
            'No lookup endpoint',
          ),
        ),
    };
    const lotService = new LotsService(
      database as unknown as DatabaseService,
      auctions as unknown as AuctionsRepository,
      lots as unknown as LotsRepository,
      {} as LotMediaRepository,
      history as unknown as LotHistoryRepository,
      mediaService as unknown as MediaServiceClient,
    );
    await expect(
      lotService.create(
        auction.id,
        createLotSchema.parse({
          lotNumber: 'LOT-001',
          title: 'Chair',
          mediaIds: [lot.id],
        }),
        actor,
        'Bearer token',
      ),
    ).rejects.toMatchObject({
      response: { code: 'MEDIA_VALIDATION_UNAVAILABLE' },
    });
    expect(database.transaction).not.toHaveBeenCalled();
  });

  it('requires explicit acceptance of auction terms during registration', async () => {
    const registrationRepo = { create: jest.fn() };
    auctions.findByIdForUpdate.mockResolvedValue({
      ...auction,
      auction_status: 'PUBLISHED',
    });
    database.transaction.mockImplementation(
      (work: (client: unknown) => Promise<unknown>) => work({}),
    );
    const { RegistrationsService } =
      await import('../registrations/registrations.service');
    const registrations = new RegistrationsService(
      database as unknown as DatabaseService,
      auctions as unknown as AuctionsRepository,
      registrationRepo as unknown as AuctionRegistrationsRepository,
    );
    await expect(
      registrations.create(
        auction.id,
        { termsAccepted: false, attributes: {} },
        actor,
      ),
    ).rejects.toMatchObject({ response: { code: 'TERMS_REQUIRED' } });
    expect(registrationRepo.create).not.toHaveBeenCalled();
  });

  it('returns reserve price and registration eligibility to the internal bidding contract', async () => {
    const biddingAuctions = {
      findForBiddingContext: jest.fn().mockResolvedValue(auction),
    };
    const biddingLots = {
      findBiddingContext: jest.fn().mockResolvedValue([
        {
          id: lot.id,
          auction_id: auction.id,
          lot_number: lot.lot_number,
          lot_status: 'PUBLISHED',
          starting_price: '80.00',
          reserve_price: '120.00',
          closing_at: auction.ends_at,
        },
      ]),
    };
    const biddingRegistrations = {
      findForBiddingContext: jest.fn().mockResolvedValue('APPROVED'),
    };
    const contextService = new BiddingContextService(
      biddingAuctions as unknown as AuctionsRepository,
      biddingLots as unknown as LotsRepository,
      biddingRegistrations as unknown as AuctionRegistrationsRepository,
    );
    const context = await contextService.get(auction.id, actor.id);
    expect(context.bidderEligible).toBe(true);
    expect(context.lots[0]?.reservePrice).toBe(120);
    expect(biddingLots.findBiddingContext).toHaveBeenCalledWith(auction.id);
  });
});
