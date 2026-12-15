const HARD_PASSWORD =
  'Use at least 8 characters with an uppercase letter, a lowercase letter, a number, and a symbol.';

export function passwordPolicyError(password: string): string | null {
  if (password.length < 8 || password.length > 128) {
    return 'Use a password between 8 and 128 characters.';
  }
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  if (!hasLower || !hasUpper || !hasDigit || !hasSymbol) return HARD_PASSWORD;
  return null;
}
