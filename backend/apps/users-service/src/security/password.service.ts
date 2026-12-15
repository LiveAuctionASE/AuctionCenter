import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { ApiException } from '../common/api.exception';
import { passwordPolicyError } from '../domain/password-policy';
import { AuthConfig } from './auth.config';

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash: string | null = null;

  constructor(private readonly config: AuthConfig) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hashRaw(
      randomBytes(24).toString('base64url'),
      this.config.passwordScryptN,
    );
  }

  assertPolicy(password: string): void {
    const message = passwordPolicyError(password);
    if (message) {
      throw new ApiException(422, 'VALIDATION_ERROR', 'Validation failed', [
        { field: 'password', message },
      ]);
    }
  }

  async hash(password: string): Promise<string> {
    this.assertPolicy(password);
    return this.hashRaw(password, this.config.passwordScryptN);
  }

  async verify(password: string, encoded: string): Promise<boolean> {
    const parts = encoded.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
      await this.spendDummy(password);
      return false;
    }

    const cost = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    if (
      !Number.isInteger(cost) ||
      cost < 2 ||
      !Number.isInteger(r) ||
      !Number.isInteger(p)
    ) {
      await this.spendDummy(password);
      return false;
    }

    const salt = Buffer.from(parts[4], 'base64url');
    const expected = Buffer.from(parts[5], 'base64url');
    const derived = await this.derive(
      password,
      salt,
      expected.length,
      cost,
      r,
      p,
    );
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  }

  /**
   * Spends a hash comparison when the account does not exist so login timing
   * stays close for known and unknown emails.
   */
  async verifyMissing(password: string): Promise<void> {
    await this.spendDummy(password);
  }

  private async spendDummy(password: string): Promise<void> {
    this.dummyHash ??= await this.hashRaw(
      randomBytes(24).toString('base64url'),
      this.config.passwordScryptN,
    );
    await this.verifyEncoded(password, this.dummyHash);
  }

  private async verifyEncoded(
    password: string,
    encoded: string,
  ): Promise<boolean> {
    const parts = encoded.split('$');
    const salt = Buffer.from(parts[4], 'base64url');
    const expected = Buffer.from(parts[5], 'base64url');
    const derived = await this.derive(
      password,
      salt,
      expected.length,
      Number(parts[1]),
      Number(parts[2]),
      Number(parts[3]),
    );
    return timingSafeEqual(derived, expected);
  }

  private async hashRaw(password: string, cost: number): Promise<string> {
    const salt = randomBytes(16);
    const derived = await this.derive(
      password,
      salt,
      KEY_LENGTH,
      cost,
      SCRYPT_R,
      SCRYPT_P,
    );
    return [
      'scrypt',
      String(cost),
      String(SCRYPT_R),
      String(SCRYPT_P),
      salt.toString('base64url'),
      derived.toString('base64url'),
    ].join('$');
  }

  private async derive(
    password: string,
    salt: Buffer,
    keyLength: number,
    cost: number,
    r: number,
    p: number,
  ): Promise<Buffer> {
    return (await scrypt(password, salt, keyLength, {
      N: cost,
      r,
      p,
      maxmem: 256 * 1024 * 1024,
    })) as Buffer;
  }
}
