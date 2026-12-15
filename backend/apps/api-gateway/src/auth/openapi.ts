import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';

const user = {
  id: '3f1c2a40-6b2e-4d1a-9c3e-1a2b3c4d5e6f',
  name: 'John Smith',
  email: 'john@example.com',
  roles: ['bidder'],
  status: 'active',
};

const userSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    email: { type: 'string', format: 'email' },
    roles: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['bidder', 'cataloguer', 'auction-manager', 'admin'],
      },
    },
    status: { type: 'string', enum: ['active', 'disabled'] },
  },
  example: user,
};

const errorSchema = {
  type: 'object',
  properties: {
    statusCode: { type: 'number' },
    code: { type: 'string' },
    message: { type: 'string' },
  },
};

function jsonBody(example: Record<string, unknown>, required: string[]) {
  return {
    required: true,
    schema: {
      type: 'object',
      required,
      properties: Object.fromEntries(
        Object.entries(example).map(([key, value]) => [
          key,
          {
            type: typeof value === 'number' ? 'number' : 'string',
            example: value,
          },
        ]),
      ),
      example,
    },
  };
}

function error(status: number, code: string, message: string) {
  return ApiResponse({
    status,
    description: message,
    schema: { ...errorSchema, example: { statusCode: status, code, message } },
  });
}

const authResultSchema = {
  type: 'object',
  properties: {
    accessToken: { type: 'string' },
    user: userSchema,
  },
  example: { accessToken: 'eyJhbGciOiJIUzI1NiJ9.signed-jwt', user },
};

export const SessionDocs = () =>
  applyDecorators(
    ApiOkResponse({
      description:
        'Authenticated user when Authorization Bearer is valid, otherwise user null',
      schema: {
        type: 'object',
        properties: {
          user: { oneOf: [userSchema, { type: 'null' }] },
        },
        example: { user: null },
      },
    }),
  );

export const RegisterDocs = () =>
  applyDecorators(
    ApiBody(
      jsonBody(
        {
          name: 'John Smith',
          email: 'john@example.com',
          password: 'SecurePassword123!',
        },
        ['name', 'email', 'password'],
      ),
    ),
    ApiCreatedResponse({
      description: 'JWT and active bidder',
      schema: authResultSchema,
    }),
    error(409, 'EMAIL_TAKEN', 'An account with this email already exists'),
    error(422, 'VALIDATION_ERROR', 'Validation failed'),
  );

export const LoginDocs = () =>
  applyDecorators(
    ApiBody(
      jsonBody({ email: 'john@example.com', password: 'SecurePassword123!' }, [
        'email',
        'password',
      ]),
    ),
    ApiOkResponse({
      description: 'JWT and authenticated user',
      schema: authResultSchema,
    }),
    error(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
  );

export const LogoutDocs = () =>
  applyDecorators(
    ApiNoContentResponse({ description: 'Current session revoked' }),
  );

export const ForgotDocs = () =>
  applyDecorators(
    ApiBody(jsonBody({ email: 'john@example.com' }, ['email'])),
    ApiNoContentResponse({
      description: 'Accepted whether or not the account exists',
    }),
  );

export const ResetDocs = () =>
  applyDecorators(
    ApiBody(
      jsonBody({ token: 'opaque-reset-token', password: 'NewPassword123!' }, [
        'token',
        'password',
      ]),
    ),
    ApiNoContentResponse({
      description: 'Password updated and sessions revoked',
    }),
    error(
      400,
      'INVALID_RECOVERY_TOKEN',
      'Recovery token is invalid or has expired',
    ),
  );

export const ProfileDocs = () =>
  applyDecorators(
    ApiBody(
      jsonBody(
        {
          name: 'John Updated',
          email: 'john.updated@example.com',
          currentPassword: 'SecurePassword123!',
        },
        ['name', 'email', 'currentPassword'],
      ),
    ),
    ApiOkResponse({ description: 'Updated user', schema: userSchema }),
    error(403, 'CURRENT_PASSWORD_INVALID', 'Current password is incorrect'),
  );

export const ChangePasswordDocs = () =>
  applyDecorators(
    ApiBody(
      jsonBody(
        { currentPassword: 'OldPassword123!', password: 'NewPassword123!' },
        ['currentPassword', 'password'],
      ),
    ),
    ApiNoContentResponse({
      description: 'Password changed and every session revoked',
    }),
    error(403, 'CURRENT_PASSWORD_INVALID', 'Current password is incorrect'),
  );

export const SessionListDocs = () =>
  applyDecorators(
    ApiOkResponse({
      description: 'Active sessions for the current user',
      schema: {
        type: 'array',
        example: [
          {
            id: '6b1d8c20-1e2f-4a3b-8c4d-5e6f708192a3',
            deviceName: 'Chrome on macOS',
            userAgent: 'Mozilla/5.0',
            ipAddress: '127.0.0.1',
            createdAt: '2026-12-14T16:00:00.000Z',
            lastActivityAt: '2026-12-14T16:05:00.000Z',
            expiresAt: '2026-12-21T16:00:00.000Z',
            current: true,
          },
        ],
      },
    }),
  );

export const RevokeSessionDocs = () =>
  applyDecorators(
    ApiParam({
      name: 'sessionId',
      format: 'uuid',
      example: '6b1d8c20-1e2f-4a3b-8c4d-5e6f708192a3',
    }),
    ApiNoContentResponse({ description: 'Session revoked' }),
  );

export const AccountListDocs = () =>
  applyDecorators(
    ApiQuery({ name: 'search', required: false, example: 'john' }),
    ApiQuery({ name: 'page', required: false, example: 1 }),
    ApiQuery({ name: 'limit', required: false, example: 100 }),
    ApiOkResponse({
      description: 'Accounts',
      schema: { type: 'array', items: userSchema, example: [user] },
    }),
  );

export const AccountUpdateDocs = () =>
  applyDecorators(
    ApiParam({ name: 'userId', format: 'uuid', example: user.id }),
    ApiBody({
      schema: {
        type: 'object',
        required: ['roles', 'status'],
        properties: {
          roles: {
            type: 'array',
            items: { type: 'string' },
            example: ['bidder', 'cataloguer'],
          },
          status: {
            type: 'string',
            enum: ['active', 'disabled'],
            example: 'active',
          },
        },
      },
    }),
    ApiOkResponse({ description: 'Updated account', schema: userSchema }),
    error(409, 'LAST_ADMIN', 'At least one active administrator must remain'),
  );
