import { JwtService } from '@nestjs/jwt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { ApiException } from '../common/api.exception';
import { JwtTokenService } from './jwt-token.service';

const secret = 'test-secret-test-secret-test-secret-32';

function createService() {
  const jwtService = new JwtService({
    secret,
    signOptions: {
      expiresIn: '15m',
      issuer: 'livebid-auth',
      audience: 'livebid-api',
      algorithm: 'HS256',
    },
    verifyOptions: {
      issuer: 'livebid-auth',
      audience: 'livebid-api',
      algorithms: ['HS256'],
    },
  });
  return new JwtTokenService(jwtService);
}

describe('JwtTokenService', () => {
  const userId = randomUUID();
  const sessionId = randomUUID();

  it('signs a token whose claims identify the user and session', () => {
    const service = createService();
    const token = service.sign(userId, sessionId);
    const decoded = jwt.decode(token) as Record<string, unknown>;
    expect(decoded.sub).toBe(userId);
    expect(decoded.sessionId).toBe(sessionId);
    expect(typeof decoded.jti).toBe('string');
    expect(decoded.iss).toBe('livebid-auth');
    expect(decoded.aud).toBe('livebid-api');
    expect(decoded.exp).toBeGreaterThan(decoded.iat as number);
    expect(decoded.roles).toBeUndefined();
    expect(decoded.password).toBeUndefined();
    expect(decoded.email).toBeUndefined();
    expect(service.verify(token)).toMatchObject({ sub: userId, sessionId });
  });

  it('rejects an expired token', () => {
    const token = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      secret,
      { expiresIn: -1, issuer: 'livebid-auth', audience: 'livebid-api' },
    );
    expect(() => createService().verify(token)).toThrow(ApiException);
    try {
      createService().verify(token);
    } catch (error) {
      expect(error).toBeInstanceOf(ApiException);
      expect((error as ApiException).getResponse()).toMatchObject({
        code: 'TOKEN_EXPIRED',
      });
    }
  });

  it('rejects a token with an invalid signature, issuer, or audience', () => {
    const service = createService();
    const wrongSecret = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      'another-secret-another-secret-32',
      { issuer: 'livebid-auth', audience: 'livebid-api' },
    );
    const wrongIssuer = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      secret,
      {
        issuer: 'other',
        audience: 'livebid-api',
      },
    );
    const wrongAudience = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      secret,
      {
        issuer: 'livebid-auth',
        audience: 'other',
      },
    );
    for (const token of [wrongSecret, wrongIssuer, wrongAudience]) {
      expect(() => service.verify(token)).toThrow(ApiException);
    }
  });

  it('rejects a token without a session id', () => {
    const token = jwt.sign({ sub: userId, jti: randomUUID() }, secret, {
      issuer: 'livebid-auth',
      audience: 'livebid-api',
    });
    try {
      createService().verify(token);
      throw new Error('expected rejection');
    } catch (error) {
      expect((error as ApiException).getResponse()).toMatchObject({
        code: 'INVALID_TOKEN',
      });
    }
  });
});
