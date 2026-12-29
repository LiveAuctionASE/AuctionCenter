import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export function unversionedApiAlias(url: string): string {
  const queryAt = url.indexOf('?');
  const path = queryAt === -1 ? url : url.slice(0, queryAt);
  const query = queryAt === -1 ? '' : url.slice(queryAt);
  if (
    !path.startsWith('/api/') ||
    /^\/api\/(?:v\d+|docs(?:\/|-|$)|health(?:\/|$))/.test(path)
  )
    return url;
  return `/api/v1${path.slice('/api'.length)}${query}`;
}

export function useUnversionedApiAlias(app: INestApplication): void {
  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.url = unversionedApiAlias(request.url);
    next();
  });
}
