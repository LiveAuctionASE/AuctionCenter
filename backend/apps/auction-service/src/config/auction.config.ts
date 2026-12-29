import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export function validateAuctionConfig(
  config: Record<string, unknown>,
): Record<string, unknown> {
  for (const key of [
    'DB_HOST',
    'DB_NAME',
    'DB_USER',
    'DB_PASSWORD',
    'INTERNAL_SERVICE_TOKEN',
  ]) {
    const value = config[key];
    if (
      typeof value !== 'string' ||
      value.trim().length === 0 ||
      value === 'change_me'
    ) {
      throw new Error(`${key} must be configured`);
    }
  }
  return config;
}

@Injectable()
export class AuctionConfig {
  readonly database: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
  readonly mediaServiceUrl: string;

  constructor(config: ConfigService) {
    this.database = {
      host: config.getOrThrow<string>('DB_HOST'),
      port: Number(config.get<string>('DB_PORT') ?? 5432),
      database: config.getOrThrow<string>('DB_NAME'),
      user: config.getOrThrow<string>('DB_USER'),
      password: config.getOrThrow<string>('DB_PASSWORD'),
    };
    this.mediaServiceUrl = (
      config.get<string>('MEDIA_SERVICE_URL') ?? 'http://127.0.0.1:3002'
    ).replace(/\/$/, '');
  }
}
