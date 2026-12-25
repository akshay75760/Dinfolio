import axios from 'axios';
import { handleOfflineRequest, shouldBypassOfflineAdapter } from '../offline/offlineAdapter';
import { closeActiveDb } from '../offline/db';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const defaultAdapter = axios.getAdapter(axios.defaults.adapter);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 70000, // 70s timeout to absorb Render cold-start wakeups seamlessly
  headers: {
    'Content-Type': 'application/json',
  },
  adapter: async (config) => {
    if (!shouldBypassOfflineAdapter(config.url)) {
      const localResult = await handleOfflineRequest(config);
      if (localResult) {
        return {
          data: localResult.data,
          status: localResult.status,
          statusText: 'OK',
          headers: {},
          config,
          request: null,
        };
      }
    }
    return defaultAdapter(config);
  },
});

// Request interceptor: Attach JWT token if available
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('dinfolio_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Handle 401 Unauthorized without wiping local IndexedDB unsynced records
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      closeActiveDb();
      localStorage.removeItem('dinfolio_token');
      localStorage.removeItem('dinfolio_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
