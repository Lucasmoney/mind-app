import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

/**
 * The only network entry point of the app.
 *
 * API keys for AI or YouTube never live here. The mobile app talks to our own
 * backend, which holds the secrets and enforces the economy.
 *
 * The server URL can be configured at build time (`EXPO_PUBLIC_API_URL`) or at
 * runtime in Settings (persisted in SQLite), so a prebuilt APK can connect to
 * any MIND backend without recompiling.
 */

const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string };
const ENV_API_URL = (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? '').trim().replace(/\/+$/, '');
const CUSTOM_URL_KEY = 'mind.customApiUrl';

function readStoredApiUrl(): string {
  try {
    const raw = Storage.getItemSync(CUSTOM_URL_KEY);
    return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  } catch {
    return '';
  }
}

export function getApiUrl(): string {
  return readStoredApiUrl() || ENV_API_URL;
}

export function getIsApiConfigured(): boolean {
  return getApiUrl().length > 0;
}

export let API_URL = getApiUrl();
export let isApiConfigured = API_URL.length > 0;

export function setCustomApiUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  const normalized = trimmed && !/^https?:\/\//i.test(trimmed) ? `http://${trimmed}` : trimmed;
  try {
    if (normalized) Storage.setItemSync(CUSTOM_URL_KEY, normalized);
    else Storage.removeItemSync(CUSTOM_URL_KEY);
  } catch {
    // Ignore storage failures in test environments.
  }
  API_URL = getApiUrl();
  isApiConfigured = API_URL.length > 0;
  return API_URL;
}

export interface HealthIntegrations {
  youtubeSearch: boolean;
  googleOAuth: boolean;
  aiProvider: string | null;
}

export async function testApiConnection(
  candidateUrl?: string,
): Promise<{ ok: boolean; url: string; message: string; integrations?: HealthIntegrations }> {
  const raw = (candidateUrl ?? getApiUrl()).trim().replace(/\/+$/, '');
  const url = raw && !/^https?:\/\//i.test(raw) ? `http://${raw}` : raw;
  if (!url) {
    return { ok: false, url: '', message: 'Informe o endereço do servidor (ex.: http://192.168.0.10:3000).' };
  }
  try {
    const response = await fetch(`${url}/health`, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      return { ok: false, url, message: `Servidor respondeu HTTP ${response.status}.` };
    }
    const data = (await response.json().catch(() => ({}))) as {
      status?: string;
      integrations?: HealthIntegrations;
    };
    if (data.status !== 'ok') {
      return { ok: false, url, message: 'Servidor respondeu, mas o banco de dados não está pronto.' };
    }
    return {
      ok: true,
      url,
      message: 'Servidor MIND conectado.',
      integrations: data.integrations,
    };
  } catch {
    return {
      ok: false,
      url,
      message: 'Não foi possível alcançar o servidor. Confira o IP, porta e se celular e PC estão no mesmo Wi-Fi.',
    };
  }
}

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
    const baseUrl = getApiUrl();
    if (!baseUrl) return false;
    try {
      const response = await fetch(`${baseUrl}/v1/auth/refresh`, {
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
  const baseUrl = getApiUrl();
  if (!baseUrl) {
    throw new ApiError(
      0,
      'API do MIND não configurada.',
      'api_not_configured',
      'Configure o endereço do servidor em Configurações → Servidor MIND (ex.: http://192.168.x.x:3000).',
    );
  }
  const { auth = true, retried = false, headers, ...rest } = init;
  const token = auth ? await getAccessToken() : null;
  const response = await fetch(`${baseUrl}${path}`, {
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
