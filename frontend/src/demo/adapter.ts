import {
  AxiosError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import { authRoutes } from './authRoutes';
import { auctionRoutes } from './auctionRoutes';
import { managementRoutes } from './managementRoutes';
import { check, DemoError } from './http';
import { demoStorageKey, loadDemo, sessionKey } from './store';
import { demoChangeEvent } from './events';
import { publishSessionChange } from '../services/sessionSync';
// No network fallback: unknown demo endpoints fail explicitly.
export function createDemoAdapter(
  storage: Storage,
  sessions: Storage,
  now = () => Date.now(),
): AxiosAdapter {
  let queue: Promise<unknown> = Promise.resolve();
  async function dispatch(config: InternalAxiosRequestConfig) {
    try {
      const state = await loadDemo(storage, now());
      const method = config.method ?? 'get';
      const path = config.url ?? '';
      const route = [...authRoutes, ...auctionRoutes, ...managementRoutes].find(
        (item) => item.method === method && item.path.test(path),
      );
      check(route, 404, 'DEMO_ENDPOINT_NOT_FOUND');
      const match = path.match(route.path)!;
      const body =
        typeof config.data === 'string'
          ? JSON.parse(config.data)
          : (config.data ?? {});
      const previousSession = sessions.getItem(sessionKey);
      const data = await route.handle(
        { state, sessions, body, query: config.params ?? {}, now: now() },
        match,
      );
      storage.setItem(demoStorageKey, JSON.stringify(state));
      if (previousSession !== sessions.getItem(sessionKey))
        publishSessionChange();
      if (method !== 'get') window.dispatchEvent(new Event(demoChangeEvent));
      return {
        data: data === undefined ? '' : data,
        status: data === undefined ? 204 : 200,
        statusText: 'Demo response',
        config,
        headers: {},
      };
    } catch (error) {
      if (!(error instanceof DemoError)) throw error;
      throw new AxiosError(error.code, 'ERR_BAD_RESPONSE', config, undefined, {
        config,
        status: error.status,
        statusText: error.code,
        headers: {},
        data: { code: error.code, ...error.details },
      });
    }
  }
  return (config) => {
    const request = queue.then(() => dispatch(config));
    queue = request.catch(() => undefined);
    return request;
  };
}
