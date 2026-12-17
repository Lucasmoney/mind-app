import { create } from 'zustand';
import {
  ApiError,
  apiRequest,
  clearSessionTokens,
  getAccessToken,
  getRefreshToken,
  isApiConfigured,
  setSessionTokens,
} from '@/services/apiClient';

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
}

type SessionStatus = 'unknown' | 'signed_out' | 'signed_in';

interface RawAuthResponse {
  accessToken?: string;
  access_token?: string;
  token?: string;
  refreshToken?: string;
  refresh_token?: string;
  user?: {
    id?: string;
    email?: string;
    displayName?: string;
    name?: string;
  };
  id?: string;
  email?: string;
  displayName?: string;
  name?: string;
}

function parseAuthResponse(data: RawAuthResponse, fallbackEmail: string, fallbackName?: string) {
  const accessToken = data.accessToken ?? data.access_token ?? data.token;
  if (!accessToken) return null;
  const rawUser = data.user ?? data;
  return {
    accessToken,
    refreshToken: data.refreshToken ?? data.refresh_token,
    user: {
      id: String(rawUser.id ?? ''),
      email: rawUser.email ?? fallbackEmail,
      displayName: rawUser.displayName ?? rawUser.name ?? fallbackName ?? fallbackEmail.split('@')[0] ?? 'Você',
    } satisfies SessionUser,
  };
}

interface SessionStore {
  user?: SessionUser;
  status: SessionStatus;
  loading: boolean;
  error?: string;
  restore: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, displayName: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useSessionStore = create<SessionStore>((set) => ({
  status: 'unknown',
  loading: false,

  restore: async () => {
    if (!isApiConfigured) {
      set({ status: 'signed_out' });
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      set({ status: 'signed_out' });
      return;
    }
    try {
      const data = await apiRequest<RawAuthResponse>('/v1/auth/me');
      const rawUser = data.user ?? data;
      set({
        status: 'signed_in',
        user: {
          id: String(rawUser.id ?? ''),
          email: rawUser.email ?? '',
          displayName: rawUser.displayName ?? rawUser.name ?? 'Você',
        },
      });
    } catch {
      await clearSessionTokens();
      set({ status: 'signed_out', user: undefined });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: undefined });
    try {
      const data = await apiRequest<RawAuthResponse>('/v1/auth/login', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email, password }),
      });
      const parsed = parseAuthResponse(data, email);
      if (!parsed) {
        set({ loading: false, error: 'O servidor respondeu sem token de acesso.' });
        return false;
      }
      await setSessionTokens(parsed.accessToken, parsed.refreshToken);
      set({ loading: false, status: 'signed_in', user: parsed.user, error: undefined });
      return true;
    } catch (error) {
      set({
        loading: false,
        error:
          error instanceof ApiError
            ? error.status === 0
              ? 'Servidor não configurado neste build.'
              : error.message
            : 'Não foi possível entrar.',
      });
      return false;
    }
  },

  register: async (email, password, displayName) => {
    set({ loading: true, error: undefined });
    try {
      const data = await apiRequest<RawAuthResponse>('/v1/auth/register', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email, password, displayName }),
      });
      const parsed = parseAuthResponse(data, email, displayName);
      if (!parsed) {
        set({ loading: false, error: 'Conta criada, mas o servidor não devolveu um token. Faça login.' });
        return false;
      }
      await setSessionTokens(parsed.accessToken, parsed.refreshToken);
      set({ loading: false, status: 'signed_in', user: parsed.user, error: undefined });
      return true;
    } catch (error) {
      set({
        loading: false,
        error:
          error instanceof ApiError
            ? error.status === 0
              ? 'Servidor não configurado neste build.'
              : error.message
            : 'Não foi possível criar a conta.',
      });
      return false;
    }
  },

  logout: async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (isApiConfigured && refreshToken) {
        await apiRequest('/v1/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      }
    } catch {
      // Local logout must always succeed, even offline.
    }
    await clearSessionTokens();
    set({ status: 'signed_out', user: undefined, error: undefined });
  },

  clearError: () => set({ error: undefined }),
}));
