import { useMemo, useState, type ReactNode } from 'react';
import type { User } from '../types/auth';
import { AuthContext } from './AuthContext';

type AuthProviderProps = {
  children: ReactNode;
};

// Temporary: everyone is a guest until the login feature sets the user here.
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const value = useMemo(() => ({ user, logout: () => setUser(null) }), [user]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
