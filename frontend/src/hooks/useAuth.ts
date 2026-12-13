import { use } from 'react';
import { AuthContext } from '../app/AuthContext';

export function useAuth() {
  return use(AuthContext);
}
