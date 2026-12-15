import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseDurationMs } from '../common/duration';

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
  secure: boolean;
};

@Injectable()
export class AuthConfig {
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
  readonly jwtExpiresMs: number;
  readonly jwtIssuer: string;
  readonly jwtAudience: string;
  readonly sessionTtlMs: number;
  readonly resetTtlMs: number;
  readonly guestTtlMs: number;
  readonly cookieSecure: boolean;
  readonly cookieSameSite: 'lax' | 'strict' | 'none';
  readonly webAppOrigin: string;
  readonly webOrigins: string[];
  readonly internalToken: string;
  readonly smtp: SmtpConfig | null;
  readonly loginRateLimit: number;
  readonly loginRateWindowMs: number;
  readonly forgotRateLimit: number;
  readonly forgotRateWindowMs: number;
  readonly resetRateLimit: number;
  readonly resetRateWindowMs: number;
  readonly passwordScryptN: number;

  constructor(config: ConfigService) {
    this.jwtSecret = required(config, 'JWT_ACCESS_SECRET', 32);
    this.jwtExpiresIn = config.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    this.jwtExpiresMs = parseDurationMs(this.jwtExpiresIn, '15m');
    this.jwtIssuer = config.get<string>('JWT_ISSUER') ?? 'livebid-auth';
    this.jwtAudience = config.get<string>('JWT_AUDIENCE') ?? 'livebid-api';
    this.sessionTtlMs = parseDurationMs(
      config.get<string>('SESSION_TTL') ?? '7d',
      '7d',
    );
    this.resetTtlMs = parseDurationMs(
      config.get<string>('PASSWORD_RESET_TTL') ?? '30m',
      '30m',
    );
    this.guestTtlMs = parseDurationMs(
      config.get<string>('GUEST_SESSION_TTL') ?? '2h',
      '2h',
    );
    this.cookieSecure =
      (config.get<string>('COOKIE_SECURE') ?? 'false') === 'true';
    const sameSite = (
      config.get<string>('COOKIE_SAMESITE') ?? 'lax'
    ).toLowerCase();
    if (sameSite !== 'lax' && sameSite !== 'strict' && sameSite !== 'none') {
      throw new Error('COOKIE_SAMESITE must be lax, strict, or none');
    }
    this.cookieSameSite = sameSite;
    this.webAppOrigin =
      config.get<string>('WEB_APP_ORIGIN') ?? 'http://localhost:5173';
    const configuredOrigins = (config.get<string>('WEB_APP_ORIGINS') ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);
    this.webOrigins = [...new Set([this.webAppOrigin, ...configuredOrigins])];
    this.internalToken = required(config, 'INTERNAL_SERVICE_TOKEN', 32);
    this.smtp = readSmtp(config);
    this.loginRateLimit = positiveInt(
      config.get<string>('LOGIN_RATE_LIMIT'),
      10,
    );
    this.loginRateWindowMs = parseDurationMs(
      config.get<string>('LOGIN_RATE_WINDOW') ?? '1m',
      '1m',
    );
    this.forgotRateLimit = positiveInt(
      config.get<string>('FORGOT_RATE_LIMIT'),
      5,
    );
    this.forgotRateWindowMs = parseDurationMs(
      config.get<string>('FORGOT_RATE_WINDOW') ?? '1m',
      '1m',
    );
    this.resetRateLimit = positiveInt(
      config.get<string>('RESET_RATE_LIMIT'),
      10,
    );
    this.resetRateWindowMs = parseDurationMs(
      config.get<string>('RESET_RATE_WINDOW') ?? '1m',
      '1m',
    );
    this.passwordScryptN = positiveInt(
      config.get<string>('PASSWORD_SCRYPT_N'),
      32768,
    );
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

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer but received "${value}"`);
  }
  return parsed;
}

function readSmtp(config: ConfigService): SmtpConfig | null {
  const host = config.get<string>('SMTP_HOST')?.trim() ?? '';
  if (!host) return null;
  const port = Number(config.get<string>('SMTP_PORT') ?? 1025);
  return {
    host,
    port,
    user: config.get<string>('SMTP_USER')?.trim() ?? '',
    password: config.get<string>('SMTP_PASSWORD') ?? '',
    from:
      config.get<string>('SMTP_FROM')?.trim() || 'LiveBid <no-reply@localhost>',
    secure: port === 465,
  };
}
