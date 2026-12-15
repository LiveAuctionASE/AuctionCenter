import { z } from 'zod';
import { passwordPolicyError } from '../../domain/password-policy';
import { ROLES } from '../../domain/user';

const newPasswordSchema = z.string().superRefine((password, context) => {
  const message = passwordPolicyError(password);
  if (message) {
    context.addIssue({ code: z.ZodIssueCode.custom, message });
  }
});

export const registerBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(120, 'Name is too long.'),
  email: z.string().trim().email('Enter a valid email address.').max(320),
  password: newPasswordSchema,
});

export const loginBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(320),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(128, 'Password is too long.'),
});

export const profileBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(120, 'Name is too long.'),
  email: z.string().trim().email('Enter a valid email address.').max(320),
  currentPassword: z.string().min(1, 'Enter your current password.').max(128),
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(128),
  password: newPasswordSchema,
});

export const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(320),
});

export const resetPasswordBodySchema = z.object({
  token: z
    .string()
    .min(20, 'Recovery token is invalid or has expired.')
    .max(512),
  password: newPasswordSchema,
});

export const refreshBodySchema = z.object({
  refreshToken: z.string().min(20).max(512).optional(),
});

export const adminUpdateBodySchema = z.object({
  roles: z.array(z.enum(ROLES)).min(1, 'Choose at least one role.'),
  status: z.enum(['active', 'disabled']),
});

export const userIdParamSchema = z.object({
  userId: z.string().uuid('Account id must be a UUID.'),
});

export const sessionIdParamSchema = z.object({
  sessionId: z.string().uuid('Session id must be a UUID.'),
});

export const listAccountsQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export const validateTokenBodySchema = z.object({
  accessToken: z.string().min(20).max(4096),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type ProfileBody = z.infer<typeof profileBodySchema>;
export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;
export type AdminUpdateBody = z.infer<typeof adminUpdateBodySchema>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
