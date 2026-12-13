import { useMemo, useState, type ReactNode } from 'react';
import * as authService from '../services/authService';
import type { LoginDetails, RegisterDetails, User } from '../types/auth';
import { AuthContext } from './AuthContext';

type AuthProviderProps = {
  children: ReactNode;
};

// Keeps the signed-in user in memory, so a page reload signs out. How the
// session is kept (cookie or token) needs to be agreed with the backend team.
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const value = useMemo(
    () => ({
      user,
      login: async (details: LoginDetails) => {
        setUser(await authService.login(details));
      },
      register: async (details: RegisterDetails) => {
        setUser(await authService.register(details));
      },
      logout: () => setUser(null),
    }),
    [user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
