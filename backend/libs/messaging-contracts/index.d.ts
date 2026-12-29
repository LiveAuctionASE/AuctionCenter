import type { z } from 'zod';

export const RPC_QUEUES: Readonly<{
  users: 'users.rpc';
}>;

export const RPC_PATTERNS: Readonly<{
  users: Readonly<{
    validateAccessToken: 'users.auth.validate_access_token';
    lookupProfiles: 'users.directory.lookup_profiles';
  }>;
}>;

export type RpcAuthUser = {
  id: string;
  name: string;
  email: string;
  roles: ('bidder' | 'cataloguer' | 'auction-manager' | 'admin')[];
  status: 'active' | 'disabled';
};

export type ValidateAccessTokenRequest = {
  accessToken: string;
};

export type ValidateAccessTokenResponse =
  | { success: true; data: { user: RpcAuthUser; sessionId: string } }
  | { success: false; error: { statusCode: number; code: string; message: string } };

export const validateAccessTokenRequestSchema: z.ZodType<ValidateAccessTokenRequest>;
export const validateAccessTokenResponseSchema: z.ZodType<ValidateAccessTokenResponse>;

export type UserProfile = { id: string; name: string };
export type LookupUserProfilesRequest = { userIds: string[] };
export type LookupUserProfilesResponse =
  | { success: true; data: { users: UserProfile[] } }
  | { success: false; error: { statusCode: number; code: string; message: string } };

export const lookupUserProfilesRequestSchema: z.ZodType<LookupUserProfilesRequest>;
export const lookupUserProfilesResponseSchema: z.ZodType<LookupUserProfilesResponse>;
