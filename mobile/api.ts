import * as SecureStore from 'expo-secure-store';

// Android emulator: 10.0.2.2. Real phone: set EXPO_PUBLIC_API_URL to your laptop's IP.
const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';
const KEY = 'accessToken';

export type User = { name: string; email: string };

async function request(path: string, method = 'GET', body?: object) {
  const token = await SecureStore.getItemAsync(KEY);
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/v1/auth/${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Transport': 'bearer',
        'X-Device-Name': 'Android app',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server.');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? `Request failed (${res.status})`);
  return data;
}

async function authenticate(path: 'login' | 'register', body: object): Promise<User> {
  const data = await request(path, 'POST', body);
  await SecureStore.setItemAsync(KEY, data.accessToken);
  return data.user;
}

export const login = (email: string, password: string) =>
  authenticate('login', { email, password });

export const register = (name: string, email: string, password: string) =>
  authenticate('register', { name, email, password });

export const currentUser = async (): Promise<User | null> =>
  (await request('session')).user;

export async function logout() {
  try {
    await request('logout', 'POST');
  } finally {
    await SecureStore.deleteItemAsync(KEY);
  }
}
