import { afterEach, describe, expect, it } from 'vitest';
import {
  AxiosError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import {
  apiClient,
  clearAccessToken,
  fetchSession,
  getAccessToken,
  onSessionExpired,
  setAccessToken,
} from '../../src/services/apiClient';
const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  clearAccessToken();
});
function installAdapter(
  handler: (config: InternalAxiosRequestConfig) => unknown | Promise<unknown>,
) {
  const calls: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config);
    return {
      data: await handler(config),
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
describe('Bearer transport', () => {
  it('sends the stored token on reads and writes without cookies, CSRF, or bootstrap', async () => {
    setAccessToken('access-one');
    const calls = installAdapter(() => ({}));
    await Promise.all([
      apiClient.post('/first', {}),
      apiClient.patch('/second', {}),
      apiClient.get('/third'),
    ]);
    expect(calls).toHaveLength(3);
    calls.forEach((config) => {
      expect(config.withCredentials).not.toBe(true);
      expect(config.headers.get('X-CSRF-Token')).toBeUndefined();
      expect(config.headers.get('Authorization')).toBe('Bearer access-one');
    });
  });
  it('allows public writes without a token or anonymous bootstrap', async () => {
    const calls = installAdapter(() => ({}));
    await apiClient.post('/auth/forgot-password', {});
    expect(calls.map((call) => call.url)).toEqual(['/auth/forgot-password']);
    expect(calls[0].headers.get('Authorization')).toBeUndefined();
  });
  it('shares session reads and removes a rejected stored token on 200 user null', async () => {
    setAccessToken('expired');
    const calls = installAdapter(() => ({ user: null }));
    await Promise.all([fetchSession(), fetchSession()]);
    expect(calls).toHaveLength(1);
    expect(getAccessToken()).toBeNull();
  });
  it('keeps a token during session outages so restoration can be retried', async () => {
    setAccessToken('retry');
    installAdapter((config) => rejectStatus(config, 503));
    await expect(fetchSession()).rejects.toMatchObject({
      response: { status: 503 },
    });
    expect(getAccessToken()).toBe('retry');
  });
  it('keeps a valid session token', async () => {
    setAccessToken('active');
    installAdapter(() => ({ user: { id: 'u1' } }));
    await fetchSession();
    expect(getAccessToken()).toBe('active');
  });
  it('clears protected access on 401 but preserves permission failures and rejected login', async () => {
    setAccessToken('active');
    let expirations = 0;
    const unsubscribe = onSessionExpired(() => {
      expirations += 1;
    });
    installAdapter((config) =>
      rejectStatus(config, config.url === '/forbidden' ? 403 : 401),
    );
    try {
      await expect(apiClient.get('/forbidden')).rejects.toBeInstanceOf(
        AxiosError,
      );
      await expect(apiClient.post('/auth/login', {})).rejects.toBeInstanceOf(
        AxiosError,
      );
      expect(expirations).toBe(0);
      expect(getAccessToken()).toBe('active');
      await expect(apiClient.get('/account')).rejects.toBeInstanceOf(
        AxiosError,
      );
      expect(expirations).toBe(1);
      expect(getAccessToken()).toBeNull();
    } finally {
      unsubscribe();
    }
  });
  it('does not let a late 401 from an older token clear a new login', async () => {
    setAccessToken('old');
    installAdapter((config) => {
      setAccessToken('new');
      return rejectStatus(config, 401);
    });
    await expect(apiClient.get('/account')).rejects.toBeInstanceOf(AxiosError);
    expect(getAccessToken()).toBe('new');
  });
  it('does not let a late guest lookup clear a new login', async () => {
    setAccessToken('old');
    installAdapter(() => {
      setAccessToken('new');
      return { user: null };
    });
    await fetchSession();
    expect(getAccessToken()).toBe('new');
  });
});
