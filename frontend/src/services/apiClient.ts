import axios from 'axios';
import { env } from '../config/env';
import type { Session } from '../types/auth';

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 10_000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
});
let csrfToken: string | undefined;
let sessionRequest: Promise<Session> | undefined;
const expiredListeners = new Set<() => void>();
export function onSessionExpired(listener: () => void) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}
export function clearCsrfToken() {
  csrfToken = undefined;
}
// Creates an anonymous session/CSRF token before public auth mutations, too.
export async function fetchSession(): Promise<Session> {
  sessionRequest ??= apiClient
    .get<Session>('/auth/session')
    .then(({ data }) => {
      if (!data.csrfToken) throw new Error('Missing CSRF token');
      csrfToken = data.csrfToken;
      return data;
    })
    .finally(() => {
      sessionRequest = undefined;
    });
  return sessionRequest;
}
apiClient.interceptors.request.use(async (config) => {
  if (!['get', 'head', 'options'].includes(config.method ?? 'get')) {
    if (!csrfToken) await fetchSession();
    config.headers.set('X-CSRF-Token', csrfToken);
  }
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
      !publicPaths.includes(error.config?.url ?? '')
    ) {
      clearCsrfToken();
      expiredListeners.forEach((listener) => listener());
    }
    return Promise.reject(error);
  },
);
