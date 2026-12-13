import { createContext } from 'react';
import type { LoginDetails, RegisterDetails, User } from '../types/auth';

export type AuthContextValue = {
  user: User | null;
  login: (details: LoginDetails) => Promise<void>;
  register: (details: RegisterDetails) => Promise<void>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  login: async () => {},
  register: async () => {},
  logout: () => {},
});
