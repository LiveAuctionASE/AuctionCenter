import { ApiException } from '../common/api.exception';
import { RateLimitService } from './rate-limit.service';

describe('RateLimitService', () => {
  it('rejects requests after the limit inside the window', () => {
    const limiter = new RateLimitService();
    limiter.consume('login:1', 2, 60_000);
    limiter.consume('login:1', 2, 60_000);
    expect(() => limiter.consume('login:1', 2, 60_000)).toThrow(ApiException);
    try {
      limiter.consume('login:1', 2, 60_000);
    } catch (error) {
      expect((error as ApiException).getResponse()).toMatchObject({
        statusCode: 429,
        code: 'RATE_LIMITED',
      });
    }
  });
});
