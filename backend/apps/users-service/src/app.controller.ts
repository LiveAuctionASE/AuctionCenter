import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from './database/database.service';

@Controller()
export class AppController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Get('health/database')
  async checkDatabase() {
    const result = await this.databaseService.query(
      `SELECT current_user, current_database(), current_schema()`,
    );

    return {
      status: 'connected',
      database: result.rows[0],
    };
  }
}
