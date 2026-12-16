import { env } from '../config/env';

const scope = env.useDemoApi ? 'demo' : env.apiBaseUrl;
export const tokenKey = `livebid.accessToken:${scope}`;
const versionKey = `livebid.sessionVersion:${scope}`;
const keys = new Set([tokenKey]);
const listeners = new Set<() => void>();
let channel: BroadcastChannel | undefined;
let pending: Promise<void> | undefined;
let restored: (() => void) | undefined;

// Only an opaque change marker goes into localStorage, never session credentials.
// It prevents a suspended tab (or a restored copy) from reviving an old login.
function version() {
  return localStorage.getItem(versionKey);
}
export function sessionVersion() {
  return sessionStorage.getItem(versionKey);
}
function isCurrent() {
  return sessionVersion() === version();
}
export function includeSessionKey(key: string) {
  keys.add(key);
}
function snapshot() {
  return Object.fromEntries(
    [...keys].map((key) => [key, sessionStorage.getItem(key)]),
  );
}
export function publishSessionChange() {
  const next = crypto.randomUUID();
  sessionStorage.setItem(versionKey, next);
  localStorage.setItem(versionKey, next);
  channel?.postMessage({ type: 'session', version: next, values: snapshot() });
}
export function onSessionChanged(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function receive(event: MessageEvent) {
  const message = event.data;
  if (message?.type === 'request') {
    if (isCurrent())
      channel?.postMessage({
        type: 'session',
        version: version(),
        values: snapshot(),
      });
    return;
  }
  if (
    message?.type !== 'session' ||
    message.version !== version() ||
    isCurrent()
  )
    return;
  if (
    !message.values ||
    ![...keys].every(
      (key) =>
        message.values[key] === null || typeof message.values[key] === 'string',
    )
  )
    return;
  for (const key of keys) {
    const value = message.values[key];
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  }
  sessionStorage.setItem(versionKey, message.version);
  restored?.();
  listeners.forEach((listener) => listener());
}

export function synchronizeSession(): Promise<void> {
  if (pending) return pending;
  if (isCurrent()) return Promise.resolve();
  // Never send a credential from an obsolete session, even if its owner is closed.
  keys.forEach((key) => sessionStorage.removeItem(key));
  pending = new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      restored = undefined;
      pending = undefined;
      resolve();
    };
    const timer = setTimeout(finish, 250);
    restored = finish;
    channel?.postMessage({ type: 'request' });
  });
  return pending;
}

export async function initializeSessionSync() {
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(`livebid.session:${scope}`);
    channel.onmessage = receive;
  }
  // Storage notifications and channel messages can arrive in either order.
  // Re-request the current snapshot if its broadcast preceded the change marker.
  window.addEventListener('storage', (event) => {
    if (event.key !== versionKey || isCurrent()) return;
    void synchronizeSession().then(() => {
      // No live peer responded (for example it logged out and closed).
      if (!isCurrent()) listeners.forEach((listener) => listener());
    });
  });
  // Retain existing tab sessions when upgrading from the tab-only implementation.
  if (!version() && [...keys].some((key) => sessionStorage.getItem(key)))
    publishSessionChange();
  await synchronizeSession();
}
