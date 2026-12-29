import type { Request, Response } from 'express';
import type { GatewayConfig } from '../security/gateway.config';
import { AuctionProxyService } from './auction-proxy.service';

describe('AuctionProxyService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('forwards the request path, query, authorization, and JSON body', async () => {
    const fetch = jest.fn().mockResolvedValue(
      new Response('{"id":"auction-id"}', {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    );
    global.fetch = fetch;
    const config = {
      auctionServiceUrl: 'http://auction-service:3003',
      timeoutMs: 5000,
    } as GatewayConfig;
    const proxy = new AuctionProxyService(config);
    const request = {
      method: 'POST',
      originalUrl: '/api/v1/auctions?include=lots',
      path: '/api/v1/auctions',
      body: { title: 'Spring sale' },
      ip: '127.0.0.1',
      header: (name: string) =>
        ({
          accept: 'application/json',
          authorization: 'Bearer access-token',
          'content-type': 'application/json',
        })[name],
    } as unknown as Request;
    const response = {
      status: jest.fn().mockReturnThis(),
      setHeader: jest.fn(),
      send: jest.fn(),
    } as unknown as Response;

    await proxy.forward(request, response);

    expect(fetch).toHaveBeenCalledWith(
      'http://auction-service:3003/api/v1/auctions?include=lots',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Spring sale' }),
        headers: expect.objectContaining({
          authorization: 'Bearer access-token',
          'content-type': 'application/json',
          'x-forwarded-for': '127.0.0.1',
        }),
      }),
    );
    expect(response.status).toHaveBeenCalledWith(201);
    expect(response.send).toHaveBeenCalledWith('{"id":"auction-id"}');
  });

  it('returns a structured unavailable error when Auction Service cannot be reached', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('connection refused'));
    const proxy = new AuctionProxyService({
      auctionServiceUrl: 'http://auction-service:3003',
      timeoutMs: 5000,
    } as GatewayConfig);
    const request = {
      method: 'GET',
      originalUrl: '/api/v1/auctions',
      path: '/api/v1/auctions',
      header: () => undefined,
    } as unknown as Request;
    const response = {} as Response;

    await expect(proxy.forward(request, response)).rejects.toMatchObject({
      response: { statusCode: 503, code: 'SERVICE_UNAVAILABLE' },
    });
  });
});
