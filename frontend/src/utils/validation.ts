export const minPasswordLength = 8;
export const passwordHint =
  '8–128 characters, including an uppercase letter, a lowercase letter, a number, and a symbol.';
export function nameError(name: string) {
  if (!name) return 'Enter your name.';
  if (name.length > 120) return 'Use at most 120 characters.';
  return undefined;
}
export function loginPasswordError(password: string) {
  if (!password) return 'Enter your password.';
  if (password.length > 128) return 'Use at most 128 characters.';
  return undefined;
}

export function emailError(email: string) {
  if (!email) return 'Enter your email address.';
  if (email.length > 320) return 'Use at most 320 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter an email address like name@example.com.';
  }
  return undefined;
}

export function newPasswordError(password: string) {
  if (!password) return 'Enter a password.';
  if (password.length < minPasswordLength) {
    return `Use at least ${minPasswordLength} characters.`;
  }
  if (password.length > 128) return 'Use at most 128 characters.';
  if (
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return 'Include an uppercase letter, a lowercase letter, a number, and a symbol.';
  }
  return undefined;
}

export function confirmPasswordError(password: string, confirmation: string) {
  if (!confirmation) return 'Enter the password again.';
  if (confirmation !== password) return 'The passwords do not match.';
  return undefined;
}

// Moves focus to the first field with an error, in the order the errors were
// added. Returns true when there was one.
export function focusFirstInvalid(
  form: HTMLFormElement,
  errors: Partial<Record<string, string>>,
) {
  const name = Object.keys(errors).find((key) => errors[key]);
  if (!name) return false;
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLElement) field.focus();
  return true;
}
