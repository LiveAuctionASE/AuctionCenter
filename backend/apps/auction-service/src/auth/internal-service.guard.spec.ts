import { ConfigService } from '@nestjs/config';
import { InternalServiceGuard } from './internal-service.guard';

function context(token?: string) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ header: () => token }) }),
  } as never;
}

describe('InternalServiceGuard', () => {
  const guard = new InternalServiceGuard({
    getOrThrow: () => 'secret-internal-token',
  } as unknown as ConfigService);

  it('accepts a matching internal service token', () => {
    expect(guard.canActivate(context('secret-internal-token'))).toBe(true);
  });

  it('rejects a missing or incorrect internal service token', () => {
    expect(() => guard.canActivate(context())).toThrow();
    expect(() => guard.canActivate(context('incorrect'))).toThrow();
  });
});
