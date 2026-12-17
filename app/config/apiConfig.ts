export const DEFAULT_RENDER_API_URL = 'https://backend-civica.onrender.com';

export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  return DEFAULT_RENDER_API_URL;
}

let activeApiBaseUrl = getDefaultApiBaseUrl();

export function getActiveApiBaseUrl(): string {
  return activeApiBaseUrl;
}

export function setActiveApiBaseUrl(url: string | null): string {
  const next = url && url.trim() ? url.trim().replace(/\/+$/, '') : getDefaultApiBaseUrl();
  activeApiBaseUrl = next;
  return next;
}

export function resolveBackendAssetUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${activeApiBaseUrl}${normalizedPath}`;
}

