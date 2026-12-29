import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './auth/auth-context';
import { DatabaseHealthRepository } from './database/database-health.repository';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly database: DatabaseHealthRepository) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Auction Service liveness' })
  health() {
    return { status: 'ok' };
  }

  @Public()
  @Get('health/database')
  @ApiOperation({ summary: 'Auction Service database connectivity' })
  async databaseHealth() {
    return {
      status: 'connected',
      database: await this.database.currentDatabase(),
    };
  }
}
