import { Controller } from '@nestjs/common';
import {
  Ctx,
  MessagePattern,
  Payload,
  RmqContext,
} from '@nestjs/microservices';
import {
  RPC_PATTERNS,
  lookupUserProfilesRequestSchema,
  lookupUserProfilesResponseSchema,
  validateAccessTokenRequestSchema,
  validateAccessTokenResponseSchema,
  type LookupUserProfilesResponse,
  type ValidateAccessTokenResponse,
} from '@auctioncenter/messaging-contracts';
import { ApiException } from '../common/api.exception';
import { safeEqual } from '../common/crypto.util';
import { AuthConfig } from '../security/auth.config';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

@Controller()
export class UsersRpcController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AuthConfig,
    private readonly users: UsersService,
  ) {}

  @MessagePattern(RPC_PATTERNS.users.validateAccessToken)
  async validateAccessToken(
    @Payload() payload: unknown,
    @Ctx() context: RmqContext,
  ): Promise<ValidateAccessTokenResponse> {
    const request = validateAccessTokenRequestSchema.safeParse(payload);
    if (!request.success) {
      return this.failure(
        422,
        'INVALID_RPC_REQUEST',
        'The RPC request is invalid',
      );
    }
    if (!this.isInternalRequest(context)) {
      return this.failure(
        401,
        'INTERNAL_UNAUTHORIZED',
        'The calling service is not authorized',
      );
    }

    try {
      const data = await this.auth.validateAccessToken(
        request.data.accessToken,
      );
      return validateAccessTokenResponseSchema.parse({ success: true, data });
    } catch (error) {
      if (error instanceof ApiException) {
        const body = error.getResponse();
        const details =
          typeof body === 'object' && body !== null
            ? (body as { code?: unknown; message?: unknown })
            : {};
        const code =
          typeof details.code === 'string'
            ? details.code
            : 'AUTH_VALIDATION_FAILED';
        const message =
          error.getStatus() === 401
            ? 'Access token is not active'
            : 'Users Service could not validate the access token';
        return this.failure(error.getStatus(), code, message);
      }
      return this.failure(
        500,
        'AUTH_SERVICE_UNAVAILABLE',
        'Users Service could not validate the access token',
      );
    }
  }

  @MessagePattern(RPC_PATTERNS.users.lookupProfiles)
  async lookupProfiles(
    @Payload() payload: unknown,
    @Ctx() context: RmqContext,
  ): Promise<LookupUserProfilesResponse> {
    const request = lookupUserProfilesRequestSchema.safeParse(payload);
    if (!request.success) {
      return this.lookupFailure(
        422,
        'INVALID_RPC_REQUEST',
        'The RPC request is invalid',
      );
    }
    if (!this.isInternalRequest(context)) {
      return this.lookupFailure(
        401,
        'INTERNAL_UNAUTHORIZED',
        'The calling service is not authorized',
      );
    }

    try {
      const users = await this.users.lookupProfiles(request.data.userIds);
      return lookupUserProfilesResponseSchema.parse({
        success: true,
        data: { users },
      });
    } catch {
      return this.lookupFailure(
        500,
        'USER_LOOKUP_FAILED',
        'Users Service could not load user profiles',
      );
    }
  }

  private isInternalRequest(context: RmqContext): boolean {
    const presentedToken =
      context.getMessage().properties.headers?.['x-internal-service-token'];
    return (
      typeof presentedToken === 'string' &&
      safeEqual(presentedToken, this.config.internalToken)
    );
  }

  private failure(
    statusCode: number,
    code: string,
    message: string,
  ): ValidateAccessTokenResponse {
    return validateAccessTokenResponseSchema.parse({
      success: false,
      error: { statusCode, code, message },
    });
  }

  private lookupFailure(
    statusCode: number,
    code: string,
    message: string,
  ): LookupUserProfilesResponse {
    return lookupUserProfilesResponseSchema.parse({
      success: false,
      error: { statusCode, code, message },
    });
  }
}
