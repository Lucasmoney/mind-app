import { beforeEach, describe, expect, it, vi } from 'vitest';

const { secure } = vi.hoisted(() => {
  process.env.EXPO_PUBLIC_API_URL = 'http://test.local';
  return { secure: new Map<string, string>() };
});

vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secure.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secure.delete(key);
  },
}));

vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));
vi.mock('expo-sqlite/kv-store', () => {
  const memory = new Map<string, string>();
  return {
    default: {
      getItemSync: (key: string) => memory.get(key) ?? null,
      setItemSync: (key: string, value: string) => { memory.set(key, value); },
      removeItemSync: (key: string) => memory.delete(key),
    },
  };
});

import { useSessionStore } from '@/state/session';
import { getAccessToken, getRefreshToken } from '@/services/apiClient';

const fetchMock = vi.fn();

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === null ? '' : JSON.stringify(body)),
  } as unknown as Response;
}

beforeEach(() => {
  secure.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  useSessionStore.setState({ user: undefined, status: 'unknown', loading: false, error: undefined });
});

describe('session store against the MIND API contract', () => {
  it('logs in, stores both tokens and keeps the user', async () => {
    fetchMock.mockResolvedValueOnce(
      response({
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
        user: { id: 'u1', email: 'ana@mind.app', displayName: 'Ana' },
        profile: null,
      }),
    );
    const ok = await useSessionStore.getState().login('ana@mind.app', '12345678');
    expect(ok).toBe(true);
    expect(await getAccessToken()).toBe('access-1');
    expect(await getRefreshToken()).toBe('refresh-1');
    expect(useSessionStore.getState().status).toBe('signed_in');
    expect(useSessionStore.getState().user?.displayName).toBe('Ana');
  });

  it('registers a new account', async () => {
    fetchMock.mockResolvedValueOnce(
      response({
        accessToken: 'access-2',
        refreshToken: 'refresh-2',
        user: { id: 'u2', email: 'bia@mind.app', displayName: 'Bia' },
      }, 201),
    );
    const ok = await useSessionStore.getState().register('bia@mind.app', '12345678', 'Bia');
    expect(ok).toBe(true);
    expect(useSessionStore.getState().user?.email).toBe('bia@mind.app');
  });

  it('restores an existing session from the stored access token', async () => {
    secure.set('mind.accessToken', 'access-3');
    fetchMock.mockResolvedValueOnce(
      response({ user: { id: 'u3', email: 'caio@mind.app', displayName: 'Caio' }, profile: null }),
    );
    await useSessionStore.getState().restore();
    expect(useSessionStore.getState().status).toBe('signed_in');
    expect(useSessionStore.getState().user?.displayName).toBe('Caio');
  });

  it('goes back to signed_out when the stored session is invalid, clearing tokens', async () => {
    secure.set('mind.accessToken', 'expired');
    fetchMock.mockResolvedValueOnce(response({ error: { code: 'invalid_token', message: 'Sessão inválida.' } }, 401));
    await useSessionStore.getState().restore();
    expect(useSessionStore.getState().status).toBe('signed_out');
    expect(secure.size).toBe(0);
  });

  it('logs out locally and tells the server with the refresh token', async () => {
    secure.set('mind.accessToken', 'access-4');
    secure.set('mind.refreshToken', 'refresh-4');
    fetchMock.mockResolvedValueOnce(response(null, 204));
    await useSessionStore.getState().logout();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/v1/auth/logout'),
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ refreshToken: 'refresh-4' }) }),
    );
    expect(secure.size).toBe(0);
    expect(useSessionStore.getState().status).toBe('signed_out');
  });

  it('reports a server error without pretending to be signed in', async () => {
    fetchMock.mockResolvedValueOnce(
      response({ error: { code: 'invalid_credentials', message: 'E-mail ou senha inválidos.' } }, 401),
    );
    const ok = await useSessionStore.getState().login('ana@mind.app', 'errada123');
    expect(ok).toBe(false);
    expect(useSessionStore.getState().status).not.toBe('signed_in');
    expect(useSessionStore.getState().error).toContain('inválidos');
  });
});
