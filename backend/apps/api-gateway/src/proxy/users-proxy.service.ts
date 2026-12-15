import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiException } from '../common/api.exception';
import { GatewayConfig } from '../security/gateway.config';
import { JwtVerifierService } from '../security/jwt-verifier.service';

@Injectable()
export class UsersProxyService {
  private readonly logger = new Logger(UsersProxyService.name);

  constructor(
    private readonly config: GatewayConfig,
    private readonly jwt: JwtVerifierService,
  ) {}

  async forward(
    request: Request,
    response: Response,
    upstreamPath: string,
    options?: { authenticate?: boolean },
  ): Promise<unknown> {
    if (options?.authenticate) {
      await this.assertActiveSession(request);
    }
    const upstream = await this.send(request, upstreamPath);
    response.status(upstream.status);
    response.setHeader('Cache-Control', 'no-store');
    for (const cookie of upstream.cookies) {
      response.append('Set-Cookie', cookie);
    }
    if (upstream.status === 204 || upstream.body === undefined) {
      response.send();
      return;
    }
    response.json(upstream.body);
  }

  private async assertActiveSession(request: Request): Promise<void> {
    const token = extractAccessToken(request);
    if (!token) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }
    this.jwt.verify(token);
    const validation = await this.send(request, '/internal/sessions/validate', {
      method: 'POST',
      body: { accessToken: token },
    });
    if (validation.status >= 400) {
      throw new ApiException(
        validation.status,
        readCode(validation.body) ?? 'UNAUTHENTICATED',
        readMessage(validation.body) ?? 'Authentication is required',
      );
    }
  }

  private async send(
    request: Request,
    upstreamPath: string,
    override?: { method?: string; body?: unknown },
  ): Promise<{
    status: number;
    body: unknown;
    cookies: string[];
  }> {
    const queryIndex = request.originalUrl.indexOf('?');
    const query = queryIndex >= 0 ? request.originalUrl.slice(queryIndex) : '';
    const url = `${this.config.usersServiceUrl}/api/v1${upstreamPath}${override ? '' : query}`;
    const method = override?.method ?? request.method;
    const headers = new Headers();
    headers.set('x-internal-service-token', this.config.internalToken);
    headers.set('accept', 'application/json');
    copyHeader(headers, request, 'cookie');
    copyHeader(headers, request, 'authorization');
    copyHeader(headers, request, 'x-csrf-token');
    copyHeader(headers, request, 'origin');
    copyHeader(headers, request, 'x-auth-transport');
    copyHeader(headers, request, 'x-device-name');
    copyHeader(headers, request, 'user-agent');
    copyHeader(headers, request, 'sec-fetch-site');
    const forwarded = request.ip || request.header('x-forwarded-for');
    if (forwarded) headers.set('x-forwarded-for', forwarded);

    let body: string | undefined;
    if (override?.body !== undefined) {
      headers.set('content-type', 'application/json');
      body = JSON.stringify(override.body);
    } else if (method !== 'GET' && method !== 'HEAD') {
      headers.set('content-type', 'application/json');
      body = JSON.stringify(request.body ?? {});
    }

    let upstream: globalThis.Response;
    try {
      upstream = await fetch(url, {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (error) {
      this.logger.error(
        `Users service request failed (${method} ${upstreamPath})`,
        error instanceof Error ? error.name : undefined,
      );
      throw new ApiException(
        503,
        'SERVICE_UNAVAILABLE',
        'Users service is unavailable',
      );
    }

    const text = await upstream.text();
    let parsed: unknown = undefined;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        this.logger.error(
          `Users service returned a non-JSON response for ${upstreamPath}`,
        );
        throw new ApiException(
          502,
          'BAD_GATEWAY',
          'Users service returned an unexpected response',
        );
      }
    }
    return {
      status: upstream.status,
      body: parsed,
      cookies:
        typeof upstream.headers.getSetCookie === 'function'
          ? upstream.headers.getSetCookie()
          : [],
    };
  }
}

function extractAccessToken(request: Request): string | null {
  const authorization = request.header('authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  const token = authorization.slice('Bearer '.length).trim();
  return token || null;
}

function copyHeader(headers: Headers, request: Request, name: string): void {
  const value = request.header(name);
  if (value) headers.set(name, value);
}

function readCode(body: unknown): string | undefined {
  if (
    typeof body === 'object' &&
    body &&
    'code' in body &&
    typeof body.code === 'string'
  ) {
    return body.code;
  }
  return undefined;
}

function readMessage(body: unknown): string | undefined {
  if (
    typeof body === 'object' &&
    body &&
    'message' in body &&
    typeof body.message === 'string'
  ) {
    return body.message;
  }
  return undefined;
}
