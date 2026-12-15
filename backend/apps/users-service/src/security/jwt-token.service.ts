import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { ApiException } from '../common/api.exception';
import { isUuid } from '../common/crypto.util';

export type AccessClaims = {
  sub: string;
  sessionId: string;
  jti: string;
};

type JwtPayload = {
  sub?: string;
  sessionId?: string;
  jti?: string;
};

@Injectable()
export class JwtTokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(userId: string, sessionId: string): string {
    const claims: AccessClaims = {
      sub: userId,
      sessionId,
      jti: randomUUID(),
    };
    return this.jwt.sign(claims);
  }

  verify(token: string): AccessClaims {
    try {
      const payload = this.jwt.verify<JwtPayload>(token);
      if (
        !payload.sub ||
        !payload.sessionId ||
        !payload.jti ||
        !isUuid(payload.sub) ||
        !isUuid(payload.sessionId)
      ) {
        throw new ApiException(401, 'INVALID_TOKEN', 'Access token is invalid');
      }
      return {
        sub: payload.sub,
        sessionId: payload.sessionId,
        jti: payload.jti,
      };
    } catch (error) {
      if (error instanceof ApiException) throw error;
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        throw new ApiException(
          401,
          'TOKEN_EXPIRED',
          'Access token has expired',
        );
      }
      throw new ApiException(401, 'INVALID_TOKEN', 'Access token is invalid');
    }
  }
}
