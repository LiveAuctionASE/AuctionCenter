import { isLocalApiRequest } from './csrf.guard';

describe('local API requests', () => {
  it('lets Swagger on port 3000 through without a CSRF token', () => {
    expect(isLocalApiRequest('http://localhost:3000', 'same-origin')).toBe(
      true,
    );
    expect(isLocalApiRequest('http://127.0.0.1:3000', undefined)).toBe(true);
  });

  it('still checks the website origin', () => {
    expect(isLocalApiRequest('http://localhost:5173', 'cross-site')).toBe(
      false,
    );
    expect(isLocalApiRequest(undefined, 'cross-site')).toBe(false);
  });
});
