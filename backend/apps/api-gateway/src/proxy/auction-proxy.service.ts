import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiException } from '../common/api.exception';
import { GatewayConfig } from '../security/gateway.config';

@Injectable()
export class AuctionProxyService {
  private readonly logger = new Logger(AuctionProxyService.name);

  constructor(private readonly config: GatewayConfig) {}

  async forward(request: Request, response: Response): Promise<void> {
    const headers = new Headers();
    for (const name of ['accept', 'authorization', 'content-type']) {
      const value = request.header(name);
      if (value) headers.set(name, value);
    }
    const forwardedFor = request.ip || request.header('x-forwarded-for');
    if (forwardedFor) headers.set('x-forwarded-for', forwardedFor);

    const method = request.method;
    const body =
      method === 'GET' || method === 'HEAD'
        ? undefined
        : JSON.stringify(request.body ?? {});

    let upstream: globalThis.Response;
    try {
      upstream = await fetch(
        `${this.config.auctionServiceUrl}${request.originalUrl}`,
        {
          method,
          headers,
          body,
          signal: AbortSignal.timeout(this.config.timeoutMs),
        },
      );
    } catch (error) {
      this.logger.error(
        `Auction Service request failed (${method} ${request.path})`,
        error instanceof Error ? error.name : undefined,
      );
      throw new ApiException(
        503,
        'SERVICE_UNAVAILABLE',
        'Auction Service is unavailable',
      );
    }

    response.status(upstream.status);
    response.setHeader('cache-control', 'no-store');
    const contentType = upstream.headers.get('content-type');
    if (contentType) response.setHeader('content-type', contentType);

    const responseBody = await upstream.text();
    response.send(responseBody || undefined);
  }
}
