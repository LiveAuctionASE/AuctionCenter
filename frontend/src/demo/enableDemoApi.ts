import { apiClient } from '../services/apiClient';
import { createDemoAdapter } from './adapter';
import { includeSessionKey } from '../services/sessionSync';
import { sessionKey } from './store';
export function enableDemoApi() {
  includeSessionKey(sessionKey);
  apiClient.defaults.adapter = createDemoAdapter(localStorage, sessionStorage);
}
