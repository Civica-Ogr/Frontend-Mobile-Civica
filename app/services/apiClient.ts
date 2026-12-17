import axios from 'axios';
import { getActiveApiBaseUrl, setActiveApiBaseUrl } from '../config/apiConfig';

const PUBLIC_AUTH_PATHS = [
  '/api/auth/signin',
  '/api/auth/signup',
  '/api/auth/verify-email',
  '/api/auth/resend-code',
];

let memoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const apiClient = axios.create({
  baseURL: getActiveApiBaseUrl(),
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export function setAuthTokenInClient(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthTokenFromClient(): string | null {
  return memoryAuthToken;
}

export function updateClientBaseUrl(url: string | null): string {
  const resolved = setActiveApiBaseUrl(url);
  apiClient.defaults.baseURL = resolved;
  return resolved;
}

export function registerUnauthorizedHandler(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export function triggerUnauthorized(): void {
  unauthorizedHandler?.();
}

apiClient.interceptors.request.use(
  (config) => {
    config.baseURL = getActiveApiBaseUrl();
    if (memoryAuthToken) {
      config.headers.Authorization = `Bearer ${memoryAuthToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl: string = error.config?.url || '';
      const isPublicAuth = PUBLIC_AUTH_PATHS.some((path) => requestUrl.includes(path));
      if (!isPublicAuth) {
        triggerUnauthorized();
      }
    }
    return Promise.reject(error);
  }
);

