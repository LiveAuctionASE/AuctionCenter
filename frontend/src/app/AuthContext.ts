import { createContext } from 'react';
import type { User } from '../types/auth';

export type AuthContextValue = {
  user: User | null;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  logout: () => {},
});
