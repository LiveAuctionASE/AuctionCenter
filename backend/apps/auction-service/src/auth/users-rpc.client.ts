import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import {
  RPC_PATTERNS,
  lookupUserProfilesRequestSchema,
  lookupUserProfilesResponseSchema,
  validateAccessTokenRequestSchema,
  validateAccessTokenResponseSchema,
  type LookupUserProfilesRequest,
  type LookupUserProfilesResponse,
  type ValidateAccessTokenRequest,
  type ValidateAccessTokenResponse,
} from '@auctioncenter/messaging-contracts';
import { firstValueFrom, timeout } from 'rxjs';
import { ApiException } from '../common/api.exception';
import type { RequestPrincipal } from './auth-context';

export const USERS_RPC_CLIENT = 'USERS_RPC_CLIENT';

@Injectable()
export class UsersRpcClient {
  private readonly timeoutMs: number;

  constructor(
    @Inject(USERS_RPC_CLIENT) private readonly client: ClientProxy,
    config: ConfigService,
  ) {
    this.timeoutMs = positiveInteger(
      config.get<string>('RABBITMQ_REQUEST_TIMEOUT_MS'),
      5000,
      'RABBITMQ_REQUEST_TIMEOUT_MS',
    );
  }

  async validateAccessToken(accessToken: string): Promise<RequestPrincipal> {
    const request = validateAccessTokenRequestSchema.parse({ accessToken });
    try {
      const raw = await firstValueFrom(
        this.client
          .send<ValidateAccessTokenResponse, ValidateAccessTokenRequest>(
            RPC_PATTERNS.users.validateAccessToken,
            request,
          )
          .pipe(timeout({ first: this.timeoutMs })),
      );
      const response = validateAccessTokenResponseSchema.safeParse(raw);
      if (!response.success)
        throw new ApiException(
          503,
          'AUTH_SERVICE_UNAVAILABLE',
          'Users Service returned an invalid RPC response',
        );
      if (!response.data.success) {
        if (response.data.error.code === 'INTERNAL_UNAUTHORIZED') {
          throw new ApiException(
            503,
            'AUTH_SERVICE_UNAVAILABLE',
            'Users Service rejected the internal RPC credentials',
          );
        }
        if (response.data.error.statusCode === 401) {
          throw new ApiException(
            401,
            'INVALID_TOKEN',
            'Access token is not active',
          );
        }
        throw new ApiException(
          503,
          'AUTH_SERVICE_UNAVAILABLE',
          'Users Service could not validate the access token',
        );
      }
      return {
        user: response.data.data.user,
        sessionId: response.data.data.sessionId,
      };
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        503,
        'AUTH_SERVICE_UNAVAILABLE',
        'Users Service could not validate the access token',
      );
    }
  }

  async lookupUserProfiles(userIds: string[]) {
    const request = lookupUserProfilesRequestSchema.parse({ userIds });
    try {
      const raw = await firstValueFrom(
        this.client
          .send<LookupUserProfilesResponse, LookupUserProfilesRequest>(
            RPC_PATTERNS.users.lookupProfiles,
            request,
          )
          .pipe(timeout({ first: this.timeoutMs })),
      );
      const response = lookupUserProfilesResponseSchema.safeParse(raw);
      if (!response.success) {
        throw new ApiException(
          503,
          'USER_DIRECTORY_UNAVAILABLE',
          'Users Service returned an invalid profile response',
        );
      }
      if (!response.data.success) {
        throw new ApiException(
          503,
          'USER_DIRECTORY_UNAVAILABLE',
          'Users Service could not load user profiles',
        );
      }
      return response.data.data.users;
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        503,
        'USER_DIRECTORY_UNAVAILABLE',
        'Users Service could not load user profiles',
      );
    }
  }
}

function positiveInteger(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed <= 0)
    throw new Error(`${name} must be a positive integer`);
  return parsed;
}
