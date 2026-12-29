import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GatewayConfig {
  readonly jwtSecret: string;
  readonly jwtIssuer: string;
  readonly jwtAudience: string;
  readonly usersServiceUrl: string;
  readonly auctionServiceUrl: string;
  readonly internalToken: string;
  readonly timeoutMs: number;
  readonly webOrigins: string[];

  constructor(config: ConfigService) {
    this.jwtSecret = required(config, 'JWT_ACCESS_SECRET', 32);
    this.jwtIssuer = config.get<string>('JWT_ISSUER') ?? 'livebid-auth';
    this.jwtAudience = config.get<string>('JWT_AUDIENCE') ?? 'livebid-api';
    this.usersServiceUrl = (
      config.get<string>('USERS_SERVICE_URL') ?? 'http://127.0.0.1:3001'
    ).replace(/\/+$/, '');
    this.auctionServiceUrl = (
      config.get<string>('AUCTION_SERVICE_URL') ?? 'http://127.0.0.1:3003'
    ).replace(/\/+$/, '');
    this.internalToken = required(config, 'INTERNAL_SERVICE_TOKEN', 32);
    this.timeoutMs = Number(
      config.get<string>('USERS_SERVICE_TIMEOUT_MS') ?? 5000,
    );
    const origin =
      config.get<string>('WEB_APP_ORIGIN') ?? 'http://localhost:5173';
    const extra = (config.get<string>('WEB_APP_ORIGINS') ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
    this.webOrigins = [...new Set([origin, ...extra])];
  }
}

function required(
  config: ConfigService,
  key: string,
  minLength: number,
): string {
  const value = config.get<string>(key)?.trim() ?? '';
  if (value.length < minLength || value === 'change_me') {
    throw new Error(
      `${key} must be set to a random value of at least ${minLength} characters`,
    );
  }
  return value;
}
