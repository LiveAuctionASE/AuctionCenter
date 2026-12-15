import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Controllers declare the version in the path, for example `v1/auth`.
 * The current web client calls `/api/auth/...` with no version segment.
 * This rewrites only that older form onto `/api/v1/...`. It is not Nest
 * versioning, and it does not register a second route.
 */
export function unversionedApiAlias(url: string): string {
  const queryAt = url.indexOf('?');
  const path = queryAt === -1 ? url : url.slice(0, queryAt);
  const query = queryAt === -1 ? '' : url.slice(queryAt);
  if (!path.startsWith('/api/') && path !== '/api') return url;
  if (path === '/api' || path === '/api/') return url;
  if (/^\/api\/v\d+(?=\/|$)/.test(path)) return url;
  if (/^\/api\/docs(?:\/|-|$)/.test(path)) return url;
  if (/^\/api\/health(?:\/|$)/.test(path)) return url;
  return `/api/v1${path.slice('/api'.length)}${query}`;
}

export function useUnversionedApiAlias(app: INestApplication): void {
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.url = unversionedApiAlias(request.url);
    next();
  });
}
