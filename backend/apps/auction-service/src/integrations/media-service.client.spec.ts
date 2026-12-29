import { ConfigService } from '@nestjs/config';
import { ApiException } from '../common/api.exception';
import { MediaServiceClient } from './media-service.client';

describe('MediaServiceClient', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('reports the missing lookup route as an unavailable integration', async () => {
    global.fetch = jest.fn().mockResolvedValue({ status: 404 }) as jest.Mock;
    const config = {
      get: (_key: string) => undefined,
    } as unknown as ConfigService;
    const client = new MediaServiceClient(config);

    await expect(
      client.assertExists(
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'Bearer token',
      ),
    ).rejects.toMatchObject({
      response: { code: 'MEDIA_VALIDATION_UNAVAILABLE' },
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3002/api/media/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      expect.objectContaining({ headers: { authorization: 'Bearer token' } }),
    );
  });

  it('does not turn a malformed successful response into a valid association', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }),
    }) as jest.Mock;
    const client = new MediaServiceClient({
      get: () => undefined,
    } as unknown as ConfigService);

    await expect(
      client.assertExists(
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'Bearer token',
      ),
    ).rejects.toBeInstanceOf(ApiException);
  });
});
