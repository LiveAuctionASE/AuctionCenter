import { apiClient } from '../services/apiClient';
import { createDemoAdapter } from './adapter';
export function enableDemoApi() {
  apiClient.defaults.adapter = createDemoAdapter(localStorage, sessionStorage);
}
