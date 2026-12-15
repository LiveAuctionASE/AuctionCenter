import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiException } from '../common/api.exception';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AccessClaims = {
  sub: string;
  sessionId: string;
  jti: string;
};

@Injectable()
export class JwtVerifierService {
  constructor(private readonly jwt: JwtService) {}

  verify(token: string): AccessClaims {
    try {
      const payload = this.jwt.verify<{
        sub?: string;
        sessionId?: string;
        jti?: string;
      }>(token);
      if (
        !payload.sub ||
        !payload.sessionId ||
        !payload.jti ||
        !UUID_PATTERN.test(payload.sub) ||
        !UUID_PATTERN.test(payload.sessionId)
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
