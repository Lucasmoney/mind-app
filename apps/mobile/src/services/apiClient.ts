import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

/**
 * The only network entry point of the app.
 *
 * API keys for AI or YouTube never live here. The mobile app talks to our own
 * backend, which holds the secrets and enforces the economy.
 */

const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string };

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? '').replace(/\/$/, '');

export const isApiConfigured = API_URL.length > 0;

const TOKEN_KEY = 'mind.accessToken';
const REFRESH_KEY = 'mind.refreshToken';

export async function getAccessToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_KEY);
  } catch {
    return null;
  }
}

export async function setSessionTokens(accessToken: string, refreshToken?: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, accessToken);
  if (refreshToken) await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
}

export async function clearSessionTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly setupHint?: string;

  constructor(status: number, message: string, code?: string, setupHint?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.setupHint = setupHint;
  }
}

let refreshInFlight: Promise<boolean> | null = null;

/** Rotate the access token once, even if several requests hit 401 together. */
async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return false;
    try {
      const response = await fetch(`${API_URL}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) {
        await clearSessionTokens();
        return false;
      }
      const data = (await response.json()) as { accessToken?: string; refreshToken?: string };
      if (!data.accessToken) {
        await clearSessionTokens();
        return false;
      }
      await setSessionTokens(data.accessToken, data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

interface ApiInit extends RequestInit {
  auth?: boolean;
  /** Internal: prevents an infinite refresh loop. */
  retried?: boolean;
}

export async function apiRequest<T>(path: string, init: ApiInit = {}): Promise<T> {
  if (!isApiConfigured) {
    throw new ApiError(
      0,
      'API do MIND não configurada.',
      'api_not_configured',
      'Defina EXPO_PUBLIC_API_URL apontando para o backend (services/api).',
    );
  }
  const { auth = true, retried = false, headers, ...rest } = init;
  const token = auth ? await getAccessToken() : null;
  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
  });

  if (response.status === 401 && auth && !retried && !path.startsWith('/v1/auth/')) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return apiRequest<T>(path, { ...init, retried: true });
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text.slice(0, 240) };
    }
  }
  if (!response.ok) {
    const record = (data ?? {}) as {
      message?: string;
      error?: string | { code?: string; message?: string; details?: { setupHint?: string } };
      code?: string;
      setupHint?: string;
    };
    const nested = typeof record.error === 'object' && record.error !== null ? record.error : undefined;
    const message =
      (typeof record.error === 'string' ? record.error : undefined) ??
      nested?.message ??
      record.message ??
      `Erro ${response.status}`;
    throw new ApiError(
      response.status,
      message,
      nested?.code ?? record.code,
      record.setupHint ?? nested?.details?.setupHint,
    );
  }
  return data as T;
}
