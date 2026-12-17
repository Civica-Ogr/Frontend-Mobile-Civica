import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { getActiveApiBaseUrl } from '../config/apiConfig';
import {
  registerUnauthorizedHandler,
  setAuthTokenInClient,
  updateClientBaseUrl,
} from '../services/apiClient';
import {
  authService,
  CitizenOnlyRoleError,
} from '../services/authService';
import { JwtResponse, Utilisateur } from '../types';
import { isTokenExpired } from '../utils/formatters';
import { storage } from '../utils/storage';

interface AuthContextValue {
  user: Utilisateur | null;
  token: string | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  apiBaseUrl: string;
  login: (jwtData: JwtResponse) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setApiBaseUrl: (url: string | null) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapJwtToCitizenUser(jwtData: JwtResponse): Utilisateur {
  return {
    id: jwtData.id,
    email: jwtData.email,
    nom: jwtData.nom,
    prenom: jwtData.prenom,
    telephone: jwtData.telephone,
    role: jwtData.role,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(getActiveApiBaseUrl);

  const logout = useCallback(async () => {
    setAuthTokenInClient(null);
    setToken(null);
    setUser(null);
    await storage.clearSession();
  }, []);

  useEffect(() => {
    const unregister = registerUnauthorizedHandler(() => {
      void logout();
    });
    return unregister;
  }, [logout]);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const customUrl = await storage.getCustomApiUrl();
        const isValidHttpsCustom = Boolean(customUrl && /^https:\/\//i.test(customUrl));
        if (customUrl && !isValidHttpsCustom) {
          await storage.saveCustomApiUrl(null);
        }
        const activeUrl = updateClientBaseUrl(isValidHttpsCustom ? customUrl : null);
        if (mounted) {
          setApiBaseUrlState(activeUrl);
        }

        const [savedToken, savedUserRaw] = await Promise.all([
          storage.getToken(),
          storage.getUser(),
        ]);

        if (!savedToken || isTokenExpired(savedToken)) {
          await storage.clearSession();
          return;
        }

        let cachedUser: Utilisateur | null = null;
        if (savedUserRaw) {
          try {
            cachedUser = JSON.parse(savedUserRaw) as Utilisateur;
          } catch {
            cachedUser = null;
          }
        }

        if (cachedUser && cachedUser.role !== 'ROLE_CITOYEN') {
          await storage.clearSession();
          return;
        }

        setAuthTokenInClient(savedToken);
        if (mounted) {
          setToken(savedToken);
          if (cachedUser) {
            setUser(cachedUser);
          }
        }

        try {
          const freshUser = await authService.getCurrentUser();
          if (mounted) {
            setUser(freshUser);
            await storage.saveUser(JSON.stringify(freshUser));
          }
        } catch (err) {
          const status = (err as { response?: { status?: number } })?.response?.status;
          if (
            err instanceof CitizenOnlyRoleError ||
            status === 401 ||
            status === 403 ||
            !cachedUser
          ) {
            if (mounted) {
              await logout();
            }
          }
        }
      } finally {
        if (mounted) {
          setIsBootstrapping(false);
        }
      }
    };

    void bootstrap();

    return () => {
      mounted = false;
    };
  }, [logout]);

  const login = useCallback(async (jwtData: JwtResponse) => {
    if (jwtData.role !== 'ROLE_CITOYEN') {
      throw new CitizenOnlyRoleError(jwtData.role);
    }

    const citizenUser = mapJwtToCitizenUser(jwtData);
    setAuthTokenInClient(jwtData.token);
    setToken(jwtData.token);
    setUser(citizenUser);

    await Promise.all([
      storage.saveToken(jwtData.token),
      storage.saveUser(JSON.stringify(citizenUser)),
    ]);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const freshUser = await authService.getCurrentUser();
      setUser(freshUser);
      await storage.saveUser(JSON.stringify(freshUser));
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (err instanceof CitizenOnlyRoleError || status === 401 || status === 403) {
        await logout();
      }
    }
  }, [token, logout]);

  const setApiBaseUrl = useCallback(async (url: string | null) => {
    await storage.saveCustomApiUrl(url);
    const updated = updateClientBaseUrl(url);
    setApiBaseUrlState(updated);
    return updated;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user && user.role === 'ROLE_CITOYEN'),
        isBootstrapping,
        apiBaseUrl,
        login,
        logout,
        refreshUser,
        setApiBaseUrl,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  return ctx;
}

