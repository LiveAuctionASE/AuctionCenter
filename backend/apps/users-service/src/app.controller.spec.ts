import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { DatabaseService } from './database/database.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: DatabaseService,
          useValue: {
            query: jest.fn().mockResolvedValue({
              rows: [
                {
                  current_user: 'users_service_user',
                  current_database: 'auctioncenter_db',
                  current_schema: 'public',
                },
              ],
            }),
          },
        },
      ],
    }).compile();

    appController = app.get(AppController);
  });

  it('reports database connectivity', async () => {
    await expect(appController.checkDatabase()).resolves.toEqual({
      status: 'connected',
      database: {
        current_user: 'users_service_user',
        current_database: 'auctioncenter_db',
        current_schema: 'public',
      },
    });
  });

  it('reports process liveness', () => {
    expect(appController.health()).toEqual({ status: 'ok' });
  });
});
