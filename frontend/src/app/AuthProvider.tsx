import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as authService from '../services/authService';
import {
  clearCsrfToken,
  fetchSession,
  onSessionExpired,
} from '../services/apiClient';
import type { LoginDetails, RegisterDetails, User } from '../types/auth';
import { AuthContext, type AuthContextValue } from './AuthContext';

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
          updateUser(null);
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
    return () => {
      revision.current += 1;
      unsubscribe();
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
        clearCsrfToken();
      },
      register: async (details: RegisterDetails) => {
        setUser(await authService.register(details));
        clearCsrfToken();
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
