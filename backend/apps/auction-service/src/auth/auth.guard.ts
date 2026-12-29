import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ApiException } from '../common/api.exception';
import {
  OPTIONAL_AUTH,
  PUBLIC_ROUTE,
  type RequestPrincipal,
} from './auth-context';
import { UsersRpcClient } from './users-rpc.client';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly usersRpc: UsersRpcClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context
      .switchToHttp()
      .getRequest<Request & { principal?: RequestPrincipal }>();
    const authorization = request.header('authorization');
    const optional = this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!authorization && optional) return true;
    if (
      !authorization?.startsWith('Bearer ') ||
      !authorization.slice(7).trim()
    ) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }

    try {
      request.principal = await this.usersRpc.validateAccessToken(
        authorization.slice(7).trim(),
      );
      return true;
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        503,
        'AUTH_SERVICE_UNAVAILABLE',
        'Authentication service is unavailable',
      );
    }
  }
}
