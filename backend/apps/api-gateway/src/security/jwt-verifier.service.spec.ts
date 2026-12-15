import { JwtService } from '@nestjs/jwt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { ApiException } from '../common/api.exception';
import { JwtVerifierService } from './jwt-verifier.service';

const secret = 'test-secret-test-secret-test-secret-32';

describe('JwtVerifierService', () => {
  const verifier = new JwtVerifierService(
    new JwtService({
      secret,
      verifyOptions: {
        issuer: 'livebid-auth',
        audience: 'livebid-api',
        algorithms: ['HS256'],
      },
    }),
  );
  const userId = randomUUID();
  const sessionId = randomUUID();

  it('reads the user id and session id from a valid access token', () => {
    const token = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      secret,
      {
        issuer: 'livebid-auth',
        audience: 'livebid-api',
      },
    );
    expect(verifier.verify(token)).toMatchObject({ sub: userId, sessionId });
  });

  it('rejects expired tokens and tokens with the wrong signature', () => {
    const expired = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      secret,
      {
        expiresIn: -1,
        issuer: 'livebid-auth',
        audience: 'livebid-api',
      },
    );
    const forged = jwt.sign(
      { sub: userId, sessionId, jti: randomUUID() },
      'other-secret-other-secret-other-32',
      {
        issuer: 'livebid-auth',
        audience: 'livebid-api',
      },
    );
    expect(() => verifier.verify(expired)).toThrow(ApiException);
    expect(() => verifier.verify(forged)).toThrow(ApiException);
  });
});
