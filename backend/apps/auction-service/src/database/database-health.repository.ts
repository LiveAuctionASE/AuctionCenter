import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from './database.service';

@Injectable()
export class DatabaseHealthRepository implements OnModuleInit {
  private readonly logger = new Logger(DatabaseHealthRepository.name);

  constructor(private readonly database: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    await this.database.query('SELECT 1');
    const result = await this.database.query<{
      auctions: string | null;
      lots: string | null;
      registrations: string | null;
      media: string | null;
      history: string | null;
    }>(
      `SELECT to_regclass('public.auctions') AS auctions, to_regclass('public.lots') AS lots,
              to_regclass('public.auction_registrations') AS registrations,
              to_regclass('public.lot_media') AS media, to_regclass('public.lot_change_history') AS history`,
    );
    if (Object.values(result.rows[0] ?? {}).some((table) => table === null)) {
      throw new Error(
        'Auction tables are missing; review and apply migrations/001_create_auction_service_tables.sql manually',
      );
    }
    this.logger.log(
      'PostgreSQL connection established and Auction Service tables verified',
    );
  }

  async currentDatabase() {
    const result = await this.database.query<{
      current_user: string;
      current_database: string;
    }>('SELECT current_user, current_database()');
    return result.rows[0];
  }
}
