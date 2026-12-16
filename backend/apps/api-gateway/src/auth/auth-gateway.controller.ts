import { Controller, Delete, Get, Patch, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { UsersProxyService } from '../proxy/users-proxy.service';
import {
  AccountListDocs,
  AccountUpdateDocs,
  ChangePasswordDocs,
  ForgotDocs,
  LoginDocs,
  LogoutDocs,
  ProfileDocs,
  RegisterDocs,
  ResetDocs,
  RevokeSessionDocs,
  SessionDocs,
  SessionListDocs,
} from './openapi';

function pathParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return encodeURIComponent(raw ?? '');
}

@ApiTags('auth')
@Controller('v1/auth')
export class AuthGatewayController {
  constructor(private readonly proxy: UsersProxyService) {}

  @Get('session')
  @SessionDocs()
  @ApiOperation({
    summary: 'Current user from Authorization Bearer, or user null',
    description:
      'Optional authentication. Swagger sends the token selected in Authorize. Missing, expired or revoked tokens return user null.',
    security: [{ bearer: [] }, {}],
  })
  session(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/session');
  }

  @Post('register')
  @RegisterDocs()
  @ApiOperation({
    summary: 'Register a bidder. No access token required.',
    description:
      'Public. Returns { accessToken, user }. Send the accessToken later as Authorization: Bearer.',
  })
  register(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/register');
  }

  @Post('login')
  @LoginDocs()
  @ApiOperation({ summary: 'Log in and receive an access token' })
  login(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/login');
  }

  @Post('logout')
  @ApiBearerAuth()
  @LogoutDocs()
  @ApiOperation({ summary: 'Log out the current session' })
  logout(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/logout', {
      authenticate: true,
    });
  }

  @Post('logout-all')
  @ApiBearerAuth()
  @LogoutDocs()
  @ApiOperation({ summary: 'Log out every device' })
  logoutAll(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/logout-all', {
      authenticate: true,
    });
  }

  @Post('forgot-password')
  @ForgotDocs()
  @ApiOperation({ summary: 'Request a password reset email' })
  forgot(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/forgot-password');
  }

  @Post('reset-password')
  @ResetDocs()
  @ApiOperation({ summary: 'Reset a password with a recovery token' })
  reset(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/reset-password');
  }

  @Get('sessions')
  @ApiBearerAuth()
  @SessionListDocs()
  @ApiOperation({ summary: 'List sessions for the authenticated user' })
  listSessions(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/auth/sessions', {
      authenticate: true,
    });
  }

  @Delete('sessions/:sessionId')
  @ApiBearerAuth()
  @RevokeSessionDocs()
  @ApiOperation({ summary: 'Revoke one session' })
  revokeSession(@Req() request: Request, @Res() response: Response) {
    const sessionId = pathParam(request.params.sessionId);
    return this.proxy.forward(
      request,
      response,
      `/auth/sessions/${sessionId}`,
      {
        authenticate: true,
      },
    );
  }
}

@ApiTags('account')
@ApiBearerAuth()
@Controller('v1/account')
export class AccountGatewayController {
  constructor(private readonly proxy: UsersProxyService) {}

  @Patch()
  @ProfileDocs()
  @ApiOperation({ summary: 'Update the current account' })
  update(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/account', {
      authenticate: true,
    });
  }

  @Post('change-password')
  @ChangePasswordDocs()
  @ApiOperation({ summary: 'Change the current password' })
  changePassword(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/account/change-password', {
      authenticate: true,
    });
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Controller('v1/admin/accounts')
export class AdminGatewayController {
  constructor(private readonly proxy: UsersProxyService) {}

  @Get()
  @AccountListDocs()
  @ApiOperation({ summary: 'List accounts' })
  list(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(request, response, '/admin/accounts', {
      authenticate: true,
    });
  }

  @Patch(':userId')
  @AccountUpdateDocs()
  @ApiOperation({ summary: 'Update an account' })
  update(@Req() request: Request, @Res() response: Response) {
    return this.proxy.forward(
      request,
      response,
      `/admin/accounts/${pathParam(request.params.userId)}`,
      {
        authenticate: true,
      },
    );
  }
}
