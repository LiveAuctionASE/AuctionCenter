export const minPasswordLength = 8;

export function emailError(email: string) {
  if (!email) return 'Enter your email address.';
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
