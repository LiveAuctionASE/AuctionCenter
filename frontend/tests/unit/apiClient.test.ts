import { afterEach, describe, expect, it } from 'vitest';
import {
  AxiosError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import {
  apiClient,
  clearCsrfToken,
  fetchSession,
  onSessionExpired,
} from '../../src/services/apiClient';
const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  clearCsrfToken();
});
function installAdapter(
  handler: (config: InternalAxiosRequestConfig) => unknown,
) {
  const calls: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config);
    return {
      data: handler(config),
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  };
  apiClient.defaults.adapter = adapter;
  return calls;
}
function rejectStatus(
  config: InternalAxiosRequestConfig,
  status: number,
): never {
  throw new AxiosError('Rejected', 'ERR_BAD_REQUEST', config, undefined, {
    config,
    status,
    statusText: 'Rejected',
    headers: {},
    data: {},
  });
}
describe('cookie and CSRF transport', () => {
  it('shares CSRF bootstrap across concurrent writes and includes cookies', async () => {
    const calls = installAdapter((config) =>
      config.url === '/auth/session'
        ? { user: null, csrfToken: 'csrf-one' }
        : {},
    );
    await Promise.all([
      apiClient.post('/first', {}),
      apiClient.patch('/second', {}),
    ]);
    expect(calls.filter((call) => call.url === '/auth/session')).toHaveLength(
      1,
    );
    const writes = calls.filter((call) => call.method !== 'get');
    expect(writes).toHaveLength(2);
    writes.forEach((config) => {
      expect(config.withCredentials).toBe(true);
      expect(config.headers.get('X-CSRF-Token')).toBe('csrf-one');
    });
  });
  it('refuses writes when CSRF bootstrap returns no token', async () => {
    const calls = installAdapter(() => ({ user: null }));
    await expect(apiClient.post('/mutation', {})).rejects.toThrow(
      'Missing CSRF token',
    );
    expect(calls.map((call) => call.url)).toEqual(['/auth/session']);
  });
  it('expires protected access on 401 but not on permission errors', async () => {
    let expirations = 0;
    const unsubscribe = onSessionExpired(() => {
      expirations += 1;
    });
    installAdapter((config) =>
      rejectStatus(config, config.url === '/forbidden' ? 403 : 401),
    );
    try {
      await expect(apiClient.get('/forbidden')).rejects.toMatchObject({
        response: { status: 403 },
      });
      expect(expirations).toBe(0);
      await expect(apiClient.get('/account')).rejects.toMatchObject({
        response: { status: 401 },
      });
      expect(expirations).toBe(1);
    } finally {
      unsubscribe();
    }
  });
  it('does not expire a session for a rejected login', async () => {
    let expirations = 0;
    const unsubscribe = onSessionExpired(() => {
      expirations += 1;
    });
    installAdapter((config) =>
      config.url === '/auth/session'
        ? { user: null, csrfToken: 'csrf' }
        : rejectStatus(config, 401),
    );
    try {
      await fetchSession();
      await expect(apiClient.post('/auth/login', {})).rejects.toBeInstanceOf(
        AxiosError,
      );
      expect(expirations).toBe(0);
    } finally {
      unsubscribe();
    }
  });
});
