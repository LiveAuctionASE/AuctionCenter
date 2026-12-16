import axios from 'axios';
import { env } from '../config/env';
import type { Session } from '../types/auth';
import { publishSessionChange, sessionVersion, tokenKey } from './sessionSync';

// Credentials stay in sessionStorage; sessionSync transfers them between live tabs.
// Isolate the opt-in demo and different API deployments from real credentials.
export const getAccessToken = () => sessionStorage.getItem(tokenKey);
export const setAccessToken = (token: string) => {
  sessionStorage.setItem(tokenKey, token);
  publishSessionChange();
};
export const clearAccessToken = () => {
  sessionStorage.removeItem(tokenKey);
  publishSessionChange();
};

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 10_000,
  headers: { Accept: 'application/json' },
});
let sessionRequest:
  | { token: string | null; version: string | null; promise: Promise<Session> }
  | undefined;
const expiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}
export function fetchSession(): Promise<Session> {
  const token = getAccessToken();
  const version = sessionVersion();
  if (sessionRequest?.token === token && sessionRequest.version === version)
    return sessionRequest.promise;
  const promise = apiClient
    .get<Session>('/auth/session')
    .then(({ data, config }) => {
      // A rejected Bearer token is reported as 200 { user: null } by this backend.
      if (
        !data.user &&
        version === sessionVersion() &&
        config.headers.get('Authorization') === `Bearer ${getAccessToken()}`
      ) {
        clearAccessToken();
      }
      return data;
    })
    .finally(() => {
      if (sessionRequest?.promise === promise) sessionRequest = undefined;
    });
  sessionRequest = { token, version, promise };
  return promise;
}
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});
apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const publicPaths = [
      '/auth/session',
      '/auth/login',
      '/auth/register',
      '/auth/forgot-password',
      '/auth/reset-password',
    ];
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !publicPaths.includes(error.config?.url ?? '') &&
      // A late failure from an older session must not sign out a new login.
      error.config?.headers.get('Authorization') ===
        (getAccessToken() ? `Bearer ${getAccessToken()}` : undefined)
    ) {
      clearAccessToken();
      expiredListeners.forEach((listener) => listener());
    }
    return Promise.reject(error);
  },
);
