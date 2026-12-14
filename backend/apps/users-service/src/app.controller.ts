import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './auth/decorators';
import { DatabaseService } from './database/database.service';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Process liveness' })
  health() {
    return { status: 'ok' };
  }

  @Public()
  @Get('health/database')
  @ApiOperation({ summary: 'Database connectivity' })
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
