const { z } = require('zod');

const RPC_QUEUES = Object.freeze({
  users: 'users.rpc',
});

const RPC_PATTERNS = Object.freeze({
  users: Object.freeze({
    validateAccessToken: 'users.auth.validate_access_token',
    lookupProfiles: 'users.directory.lookup_profiles',
  }),
});

const authUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  roles: z.array(z.enum(['bidder', 'cataloguer', 'auction-manager', 'admin'])),
  status: z.enum(['active', 'disabled']),
});

const validateAccessTokenRequestSchema = z.object({
  accessToken: z.string().min(1).max(4096),
});

const validateAccessTokenResponseSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    data: z.object({ user: authUserSchema, sessionId: z.string().uuid() }),
  }),
  z.object({
    success: z.literal(false),
    error: z.object({
      statusCode: z.number().int().min(400).max(599),
      code: z.string().min(1),
      message: z.string().min(1),
    }),
  }),
]);

const lookupUserProfilesRequestSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(200),
});

const userProfileSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

const lookupUserProfilesResponseSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    data: z.object({ users: z.array(userProfileSchema) }),
  }),
  z.object({
    success: z.literal(false),
    error: z.object({
      statusCode: z.number().int().min(400).max(599),
      code: z.string().min(1),
      message: z.string().min(1),
    }),
  }),
]);

module.exports = {
  RPC_QUEUES,
  RPC_PATTERNS,
  validateAccessTokenRequestSchema,
  validateAccessTokenResponseSchema,
  lookupUserProfilesRequestSchema,
  lookupUserProfilesResponseSchema,
};
