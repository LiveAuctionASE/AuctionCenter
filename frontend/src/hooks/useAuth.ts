import { use } from 'react';
import { AuthContext } from '../app/AuthContext';

export function useAuth() {
  const context = use(AuthContext);
  if (!context) throw new Error('useAuth requires AuthProvider');
  return context;
}
