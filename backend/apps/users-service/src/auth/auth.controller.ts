import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiException } from '../common/api.exception';
import type { AuthUser } from '../domain/user';
import { SessionsService } from '../sessions/sessions.service';
import { AuthService } from './auth.service';
import { CurrentSessionId, CurrentUser, Public } from './decorators';
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
  sessionIdParamSchema,
  type ForgotPasswordBody,
  type LoginBody,
  type RegisterBody,
  type ResetPasswordBody,
} from './dto/schemas';
import { NoStoreInterceptor } from './no-store.interceptor';
import { extractAccessToken } from './access-token';
import { clientAddress, requestMeta } from './request-meta';

@ApiTags('auth')
@UseInterceptors(NoStoreInterceptor)
@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
  ) {}

  @Public()
  @Get('session')
  @ApiOperation({
    summary: 'Return the user for a Bearer token, or user null',
    security: [{ bearer: [] }, {}],
  })
  async session(@Req() request: Request) {
    const token = extractAccessToken(request);
    if (!token) return { user: null };
    try {
      const result = await this.auth.validateAccessToken(token);
      return { user: result.user };
    } catch (error) {
      if (error instanceof ApiException && error.getStatus() === 401)
        return { user: null };
      throw error;
    }
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register an active bidder and return a JWT' })
  async register(
    @Body({ schema: registerBodySchema }) body: RegisterBody,
    @Req() request: Request,
  ) {
    const result = await this.auth.register(
      body.name,
      body.email,
      body.password,
      requestMeta(request),
    );
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in and return a JWT for this device session' })
  async login(
    @Body({ schema: loginBodySchema }) body: LoginBody,
    @Req() request: Request,
  ) {
    const result = await this.auth.login(
      body.email,
      body.password,
      requestMeta(request),
      clientAddress(request),
    );
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current session' })
  async logout(
    @CurrentUser() user: AuthUser,
    @CurrentSessionId() sessionId: string,
  ) {
    await this.sessions.revokeSession(sessionId, user.id);
  }

  @Post('logout-all')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke every session for the authenticated user' })
  async logoutAll(@CurrentUser() user: AuthUser) {
    await this.auth.logoutAll(user.id);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Send a password reset email when the account exists',
  })
  async forgotPassword(
    @Body({ schema: forgotPasswordBodySchema }) body: ForgotPasswordBody,
    @Req() request: Request,
  ) {
    await this.auth.forgotPassword(body.email, clientAddress(request));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Consume a reset token, change the password, and revoke sessions',
  })
  async resetPassword(
    @Body({ schema: resetPasswordBodySchema }) body: ResetPasswordBody,
    @Req() request: Request,
  ) {
    await this.auth.resetPassword(
      body.token,
      body.password,
      clientAddress(request),
    );
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List the authenticated user sessions' })
  listSessions(
    @CurrentUser() user: AuthUser,
    @CurrentSessionId() sessionId: string,
  ) {
    return this.sessions.listOwnSessions(user.id, sessionId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Revoke one session owned by the user, or any session as an admin',
  })
  async revokeSession(
    @Param({ schema: sessionIdParamSchema }) params: { sessionId: string },
    @CurrentUser() user: AuthUser,
  ) {
    await this.sessions.revokeOwnedSession(params.sessionId, user);
  }
}
