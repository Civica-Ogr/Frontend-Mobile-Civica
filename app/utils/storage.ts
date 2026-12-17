import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const memoryFallback = new Map<string, string>();

const TOKEN_KEY = 'civica_citizen_token';
const USER_KEY = 'civica_citizen_user';
const API_URL_KEY = 'civica_api_base_url';
const RECENT_TRACKING_KEY = 'civica_recent_tracking';
const READ_ALERTS_KEY = 'civica_read_alerts';

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memoryFallback.set(key, value);
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return await AsyncStorage.getItem(key);
  }
}

async function removeSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(key);
    } catch {
      memoryFallback.delete(key);
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    await AsyncStorage.removeItem(key);
  }
}

export const storage = {
  // Session JWT Citoyen
  saveToken: (token: string) => setSecureItem(TOKEN_KEY, token),
  getToken: () => getSecureItem(TOKEN_KEY),
  clearToken: () => removeSecureItem(TOKEN_KEY),

  saveUser: (userJson: string) => setSecureItem(USER_KEY, userJson),
  getUser: () => getSecureItem(USER_KEY),
  clearUser: () => removeSecureItem(USER_KEY),

  clearSession: async () => {
    await Promise.all([removeSecureItem(TOKEN_KEY), removeSecureItem(USER_KEY)]);
  },

  // Configuration URL Backend
  saveCustomApiUrl: async (url: string | null) => {
    if (!url || !url.trim()) {
      await AsyncStorage.removeItem(API_URL_KEY);
    } else {
      await AsyncStorage.setItem(API_URL_KEY, url.trim().replace(/\/+$/, ''));
    }
  },
  getCustomApiUrl: () => AsyncStorage.getItem(API_URL_KEY),

  // Historique local des recherches de suivi
  getRecentTrackingNumbers: async (): Promise<string[]> => {
    try {
      const raw = await AsyncStorage.getItem(RECENT_TRACKING_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  addRecentTrackingNumber: async (numero: string): Promise<string[]> => {
    const clean = numero.trim().toUpperCase();
    if (!clean) return [];
    const current = await storage.getRecentTrackingNumbers();
    const updated = [clean, ...current.filter((item) => item !== clean)].slice(0, 6);
    await AsyncStorage.setItem(RECENT_TRACKING_KEY, JSON.stringify(updated));
    return updated;
  },

  clearRecentTrackingNumbers: () => AsyncStorage.removeItem(RECENT_TRACKING_KEY),

  // Alertes d'activité lues localement
  getReadAlertIds: async (): Promise<string[]> => {
    try {
      const raw = await AsyncStorage.getItem(READ_ALERTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  markAlertIdsRead: async (ids: string[]): Promise<void> => {
    const existing = await storage.getReadAlertIds();
    const merged = Array.from(new Set([...existing, ...ids])).slice(-200);
    await AsyncStorage.setItem(READ_ALERTS_KEY, JSON.stringify(merged));
  },
};

