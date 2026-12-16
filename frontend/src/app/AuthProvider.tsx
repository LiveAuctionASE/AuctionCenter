import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as authService from '../services/authService';
import { fetchSession, onSessionExpired } from '../services/apiClient';
import type { LoginDetails, RegisterDetails, User } from '../types/auth';
import { AuthContext, type AuthContextValue } from './AuthContext';
import { onSessionChanged, synchronizeSession } from '../services/sessionSync';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, updateUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');
  const revision = useRef(0);
  const setUser = useCallback((next: User | null) => {
    revision.current += 1;
    updateUser(next?.status === 'disabled' ? null : next);
    setStatus('ready');
  }, []);
  const loadSession = useCallback(() => {
    const requestRevision = ++revision.current;
    return fetchSession().then(
      (session) => {
        if (revision.current === requestRevision) setUser(session.user);
      },
      () => {
        if (revision.current === requestRevision) {
          // An outage says nothing about whether the last confirmed session is valid.
          setStatus('error');
        }
      },
    );
  }, [setUser]);
  const refresh = useCallback(async () => {
    setStatus('loading');
    await loadSession();
  }, [loadSession]);
  useEffect(() => {
    void loadSession();
    const unsubscribe = onSessionExpired(() => setUser(null));
    const revalidate = async () => {
      await synchronizeSession();
      await loadSession();
    };
    const changed = onSessionChanged(() => {
      // A different session must be verified before exposing the previous user's UI.
      updateUser(null);
      setStatus('loading');
      void loadSession();
    });
    const visible = () => {
      if (document.visibilityState === 'visible') void revalidate();
    };
    window.addEventListener('focus', revalidate);
    document.addEventListener('visibilitychange', visible);
    // Detect server-side revocation even when the user makes no API requests.
    const timer = window.setInterval(() => {
      void revalidate();
    }, 30_000);
    return () => {
      revision.current += 1;
      unsubscribe();
      changed();
      window.removeEventListener('focus', revalidate);
      document.removeEventListener('visibilitychange', visible);
      window.clearInterval(timer);
    };
  }, [loadSession, setUser]);
  const value = useMemo(
    () => ({
      user,
      status,
      refresh,
      setUser,
      login: async (details: LoginDetails) => {
        setUser(await authService.login(details));
      },
      register: async (details: RegisterDetails) => {
        setUser(await authService.register(details));
      },
      logout: async () => {
        await authService.logout();
        setUser(null);
      },
    }),
    [user, status, refresh, setUser],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}
