import { createContext } from 'react';
import type { LoginDetails, RegisterDetails, User } from '../types/auth';
export type AuthContextValue = {
  user: User | null;
  status: 'loading' | 'ready' | 'error';
  refresh: () => Promise<void>;
  setUser: (user: User) => void;
  login: (details: LoginDetails) => Promise<void>;
  register: (details: RegisterDetails) => Promise<void>;
  logout: () => Promise<void>;
};
export const AuthContext = createContext<AuthContextValue | null>(null);
