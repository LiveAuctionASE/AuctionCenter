import type { Request } from 'express';

export type RequestMeta = {
  ipAddress: string | null;
  userAgent: string | null;
  deviceName: string | null;
  origin: string | null;
};

export function requestMeta(request: Request): RequestMeta {
  const forwarded = request.header('x-forwarded-for');
  const ipAddress =
    (forwarded?.split(',')[0] ?? request.ip ?? '').trim() || null;
  const userAgent = request.header('user-agent')?.slice(0, 512) ?? null;
  const deviceName =
    request.header('x-device-name')?.trim().slice(0, 200) || null;
  return {
    ipAddress: ipAddress?.slice(0, 64) ?? null,
    userAgent,
    deviceName,
    origin: request.header('origin') ?? null,
  };
}

export function clientAddress(request: Request): string {
  return requestMeta(request).ipAddress ?? 'unknown';
}

export function wantsBearer(request: Request): boolean {
  return (request.header('x-auth-transport') ?? '').toLowerCase() === 'bearer';
}
