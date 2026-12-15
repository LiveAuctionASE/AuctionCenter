import { passwordPolicyError } from './password-policy';

describe('password policy', () => {
  it('accepts an 8-character password with mixed case, a number, and a symbol', () => {
    expect(passwordPolicyError('Abcd123!')).toBeNull();
  });

  it('rejects a short password and a password that misses a required kind of character', () => {
    expect(passwordPolicyError('short')).toMatch(/8 and 128/);
    expect(passwordPolicyError('x'.repeat(129))).toMatch(/8 and 128/);
    expect(passwordPolicyError('password123')).toMatch(/uppercase/);
    expect(passwordPolicyError('PASSWORD1!')).toMatch(/lowercase/);
    expect(passwordPolicyError('Password!')).toMatch(/number/);
    expect(passwordPolicyError('Password1')).toMatch(/symbol/);
  });
});
