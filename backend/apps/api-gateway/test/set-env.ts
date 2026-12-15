import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(__dirname, '../../users-service/.env'), quiet: true });

process.env.JWT_ACCESS_SECRET ??= 'test-secret-test-secret-test-secret-32';
process.env.INTERNAL_SERVICE_TOKEN ??= 'test-internal-token-test-internal-32';
process.env.JWT_ACCESS_EXPIRES_IN ??= '15m';
process.env.JWT_ISSUER ??= 'livebid-auth';
process.env.JWT_AUDIENCE ??= 'livebid-api';
process.env.WEB_APP_ORIGIN ??= 'http://localhost:5173';
process.env.WEB_APP_ORIGINS ??=
  'http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080';
process.env.COOKIE_SECURE ??= 'false';
process.env.PASSWORD_SCRYPT_N ??= '16384';
process.env.LOGIN_RATE_LIMIT ??= '1000';
process.env.FORGOT_RATE_LIMIT ??= '1000';
process.env.RESET_RATE_LIMIT ??= '1000';
process.env.SESSION_TTL ??= '7d';
process.env.USERS_SERVICE_TIMEOUT_MS ??= '5000';
