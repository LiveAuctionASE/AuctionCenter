import { passwordResetLink } from './user';

describe('password reset links', () => {
  it('builds the link from the configured origin', () => {
    const link = passwordResetLink('http://localhost:5173/', 'opaque-token');
    expect(link).toBe(
      'http://localhost:5173/reset-password?token=opaque-token',
    );
    expect(link).not.toContain('evil.example');
  });
});
