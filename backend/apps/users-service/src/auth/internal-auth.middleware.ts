import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { safeEqual } from '../common/crypto.util';
import { AuthConfig } from '../security/auth.config';

const OPEN_PATH = /(?:^|\/)(?:health(?:\/database)?|docs(?:\/.*)?)\/?$/;

@Injectable()
export class InternalAuthMiddleware implements NestMiddleware {
  constructor(private readonly config: AuthConfig) {}

  use(request: Request, response: Response, next: NextFunction): void {
    if (isOpenPath(request)) {
      next();
      return;
    }
    const presented = request.header('x-internal-service-token') ?? '';
    if (!presented || !safeEqual(presented, this.config.internalToken)) {
      response.setHeader('Cache-Control', 'no-store');
      response.status(401).json({
        statusCode: 401,
        code: 'INTERNAL_UNAUTHORIZED',
        message: 'Request is not authorized',
      });
      return;
    }
    next();
  }
}

function isOpenPath(request: Request): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const candidates = [
    request.path,
    request.baseUrl,
    request.originalUrl,
    request.url,
  ];
  return candidates.some(
    (value) => typeof value === 'string' && OPEN_PATH.test(value.split('?')[0]),
  );
}
