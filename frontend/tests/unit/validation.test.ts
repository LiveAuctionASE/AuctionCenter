import { describe, expect, it } from 'vitest';
import {
  confirmPasswordError,
  nameError,
  loginPasswordError,
  emailError,
  focusFirstInvalid,
  newPasswordError,
} from '../../src/utils/validation';

describe('account form validation', () => {
  it.each(['', 'plain-text', 'a@b', 'a b@example.com', 'a@example.'])(
    'rejects invalid email %j',
    (email) => expect(emailError(email)).toBeTypeOf('string'),
  );

  it('accepts a valid email address', () => {
    expect(emailError('bidder+auction@example.com')).toBeUndefined();
  });

  it('enforces the new-password boundary', () => {
    expect(newPasswordError('')).toBe('Enter a password.');
    expect(newPasswordError('1234567')).toBe('Use at least 8 characters.');
    expect(newPasswordError('Abcdef1!')).toBeUndefined();
    expect(newPasswordError('Aa1!' + 'a'.repeat(124))).toBeUndefined();
    expect(newPasswordError('Aa1!' + 'a'.repeat(125))).toBeTypeOf('string');
  });

  it('requires confirmation to be present and match', () => {
    expect(confirmPasswordError('password123', '')).toBe(
      'Enter the password again.',
    );
    expect(confirmPasswordError('password123', 'Password123')).toBe(
      'The passwords do not match.',
    );
    expect(confirmPasswordError('password123', 'password123')).toBeUndefined();
  });

  it('focuses the first invalid field, skipping cleared errors', () => {
    const form = document.createElement('form');
    form.innerHTML = '<input name="email"><input name="password">';
    document.body.append(form);
    try {
      expect(
        focusFirstInvalid(form, { email: undefined, password: 'Too short' }),
      ).toBe(true);
      expect(document.activeElement).toBe(form.elements.namedItem('password'));
      expect(focusFirstInvalid(form, {})).toBe(false);
      // Stale errors must not crash the form when a field no longer exists.
      expect(focusFirstInvalid(form, { removed: 'Required' })).toBe(true);
    } finally {
      form.remove();
    }
  });
});

it.each(['abcdefgh', 'ABCDEFGH1!', 'abcdefgh1!', 'Abcdefgh!', 'Abcdefg1'])(
  'rejects new passwords missing a required class: %s',
  (password) => {
    expect(newPasswordError(password)).toBeTypeOf('string');
  },
);
it('matches name, email and login length limits without applying new-password policy at login', () => {
  expect(nameError('')).toBeTypeOf('string');
  expect(nameError('A'.repeat(121))).toBeTypeOf('string');
  expect(nameError('A'.repeat(120))).toBeUndefined();
  expect(emailError('a'.repeat(310) + '@example.com')).toBeTypeOf('string');
  expect(loginPasswordError('')).toBeTypeOf('string');
  expect(loginPasswordError('a'.repeat(129))).toBeTypeOf('string');
  expect(loginPasswordError('old')).toBeUndefined();
});
