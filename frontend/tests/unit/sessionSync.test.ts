import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let marker: string;
let sync: typeof import('../../src/services/sessionSync');
let channel: {
  onmessage: (event: MessageEvent) => void;
  postMessage: ReturnType<typeof vi.fn>;
};
function receive(version: string, token: string | null) {
  channel.onmessage(
    new MessageEvent('message', {
      data: {
        type: 'session',
        version,
        values: { [sync.tokenKey]: token },
      },
    }),
  );
}
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  vi.spyOn(window, 'addEventListener');
  channel = { onmessage: () => {}, postMessage: vi.fn() };
  vi.stubGlobal(
    'BroadcastChannel',
    vi.fn(function () {
      return channel;
    }),
  );
  sync = await import('../../src/services/sessionSync');
  marker = sync.tokenKey.replace(
    'livebid.accessToken:',
    'livebid.sessionVersion:',
  );
});
afterEach(() => {
  for (const [type, listener] of vi.mocked(window.addEventListener).mock
    .calls) {
    window.removeEventListener(type, listener);
  }
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('same-origin session synchronization', () => {
  it('recovers when a broadcast arrives before the storage change notification', async () => {
    await sync.initializeSessionSync();
    const listener = vi.fn();
    sync.onSessionChanged(listener);
    receive('next', 'shared');
    expect(sessionStorage.getItem(sync.tokenKey)).toBeNull();
    localStorage.setItem(marker, 'next');
    window.dispatchEvent(new StorageEvent('storage', { key: marker }));
    expect(channel.postMessage).toHaveBeenCalledWith({ type: 'request' });
    receive('next', 'shared');
    await Promise.resolve();
    expect(sessionStorage.getItem(sync.tokenKey)).toBe('shared');
    expect(listener).toHaveBeenCalledOnce();
  });
  it('notifies a stale tab when the tab that logged out has already closed', async () => {
    await sync.initializeSessionSync();
    sessionStorage.setItem(sync.tokenKey, 'stale');
    const listener = vi.fn();
    sync.onSessionChanged(listener);
    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }));
    expect(channel.postMessage).not.toHaveBeenCalled();
    localStorage.setItem(marker, 'logout');
    window.dispatchEvent(new StorageEvent('storage', { key: marker }));
    await vi.advanceTimersByTimeAsync(250);
    expect(sessionStorage.getItem(sync.tokenKey)).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
  });
  it('migrates an existing tab credential and answers requests from a new tab', async () => {
    sessionStorage.setItem(sync.tokenKey, 'existing');
    await sync.initializeSessionSync();
    channel.postMessage.mockClear();
    channel.onmessage(
      new MessageEvent('message', { data: { type: 'request' } }),
    );
    expect(channel.postMessage).toHaveBeenCalledWith({
      type: 'session',
      version: localStorage.getItem(marker),
      values: { [sync.tokenKey]: 'existing' },
    });
  });
  it('rejects malformed or unrelated messages without changing the session', async () => {
    await sync.initializeSessionSync();
    localStorage.setItem(marker, 'current');
    for (const data of [
      null,
      { type: 'unknown' },
      { type: 'session', version: 'current' },
      { type: 'session', version: 'current', values: { [sync.tokenKey]: 42 } },
    ]) {
      channel.onmessage(new MessageEvent('message', { data }));
    }
    expect(sessionStorage.getItem(sync.tokenKey)).toBeNull();
    expect(sync.sessionVersion()).toBeNull();
  });
  it('shares concurrent restoration attempts', async () => {
    await sync.initializeSessionSync();
    localStorage.setItem(marker, 'current');
    const first = sync.synchronizeSession();
    expect(sync.synchronizeSession()).toBe(first);
    receive('current', 'shared');
    await first;
  });
  it('preserves same-tab reloads when BroadcastChannel is unavailable', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    sessionStorage.setItem(sync.tokenKey, 'existing');
    await sync.initializeSessionSync();
    expect(sessionStorage.getItem(sync.tokenKey)).toBe('existing');
  });
  it('publishes credentials through the channel and only a change marker to localStorage', async () => {
    await sync.initializeSessionSync();
    sessionStorage.setItem(sync.tokenKey, 'credential');
    sync.publishSessionChange();
    expect(channel.postMessage).toHaveBeenLastCalledWith({
      type: 'session',
      version: localStorage.getItem(marker),
      values: { [sync.tokenKey]: 'credential' },
    });
    expect(Object.keys(localStorage)).toEqual([marker]);
    expect(JSON.stringify(localStorage)).not.toContain('credential');
  });
  it('restores a new tab from a live peer before bootstrapping authentication', async () => {
    localStorage.setItem(marker, 'current');
    const restored = sync.initializeSessionSync();
    expect(channel.postMessage).toHaveBeenCalledWith({ type: 'request' });
    receive('current', 'shared');
    await restored;
    expect(sessionStorage.getItem(sync.tokenKey)).toBe('shared');
  });
  it('ignores a delayed response for an obsolete login', async () => {
    await sync.initializeSessionSync();
    localStorage.setItem(marker, 'new-login');
    receive('old-login', 'obsolete');
    expect(sessionStorage.getItem(sync.tokenKey)).toBeNull();
    receive('new-login', 'active');
    expect(sessionStorage.getItem(sync.tokenKey)).toBe('active');
  });
  it('clears a suspended tab after logout even if the other tabs have closed', async () => {
    sessionStorage.setItem(sync.tokenKey, 'stale');
    sessionStorage.setItem(marker, 'old');
    localStorage.setItem(marker, 'logged-out');
    const restored = sync.initializeSessionSync();
    expect(sessionStorage.getItem(sync.tokenKey)).toBeNull();
    await vi.advanceTimersByTimeAsync(250);
    await restored;
    channel.onmessage(
      new MessageEvent('message', { data: { type: 'request' } }),
    );
    expect(channel.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session' }),
    );
  });
  it('notifies subscribers on logout and does not echo the received credentials', async () => {
    await sync.initializeSessionSync();
    const listener = vi.fn();
    const unsubscribe = sync.onSessionChanged(listener);
    localStorage.setItem(marker, 'logout');
    receive('logout', null);
    expect(listener).toHaveBeenCalledOnce();
    expect(channel.postMessage).not.toHaveBeenCalled();
    unsubscribe();
    localStorage.setItem(marker, 'another');
    receive('another', 'another-token');
    expect(listener).toHaveBeenCalledOnce();
  });
  it('keeps demo session data in sessionStorage during transfer', async () => {
    sync.includeSessionKey('livebid.demo.session');
    await sync.initializeSessionSync();
    localStorage.setItem(marker, 'demo');
    channel.onmessage(
      new MessageEvent('message', {
        data: {
          type: 'session',
          version: 'demo',
          values: {
            [sync.tokenKey]: null,
            'livebid.demo.session': '{"id":"demo-bidder","version":1}',
          },
        },
      }),
    );
    expect(sessionStorage.getItem('livebid.demo.session')).toContain(
      'demo-bidder',
    );
    expect(JSON.stringify(localStorage)).not.toContain('demo-bidder');
  });
});
