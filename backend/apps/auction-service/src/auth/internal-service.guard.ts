import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { ApiException } from '../common/api.exception';

@Injectable()
export class InternalServiceGuard implements CanActivate {
  private readonly token: string;
  constructor(config: ConfigService) {
    this.token = config.getOrThrow<string>('INTERNAL_SERVICE_TOKEN');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ header(name: string): string | undefined }>();
    const presented = request.header('x-internal-service-token') ?? '';
    const expected = Buffer.from(this.token);
    const actual = Buffer.from(presented);
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      throw new ApiException(
        401,
        'INTERNAL_UNAUTHORIZED',
        'Request is not authorized',
      );
    }
    return true;
  }
}
