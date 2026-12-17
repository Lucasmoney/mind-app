import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ConfigError, loadConfig, type GoogleOAuthSettings } from '../../src/config.js';
import {
  createGoogleOAuthClient,
  createYouTubeApiClient,
  GOOGLE_OAUTH_SCOPES,
  GoogleApiError,
  GoogleOAuthError,
  type GoogleOAuthClient,
  type YouTubeApiClient,
  type YoutubeListOptions,
} from '../../src/modules/google/google.client.js';
import type {
  GoogleAccountRecord,
  GoogleAccountTokenUpdate,
  GoogleRepository,
  OAuthStateRecord,
} from '../../src/modules/google/google.repository.js';
import { createGoogleService, GOOGLE_STATE_TTL_MS } from '../../src/modules/google/google.service.js';
import { createTokenCipher } from '../../src/modules/google/token-cipher.js';

const CONFIG: GoogleOAuthSettings = {
  clientId: 'client-id.apps.googleusercontent.com',
  clientSecret: 'client-secret-value',
  redirectUri: 'http://localhost:3000/v1/google/callback',
  tokenEncryptionKey: 'ab'.repeat(32),
  appRedirectUri: 'mind://oauth/google',
};

const REDIRECT_OK = 'mind://oauth/google?status=ok';
const redirectError = (reason: string) => `mind://oauth/google?status=error&reason=${reason}`;

interface FakeRepository extends GoogleRepository {
  accounts: Map<string, GoogleAccountRecord>;
  states: Map<string, OAuthStateRecord>;
  updates: { userId: string; data: GoogleAccountTokenUpdate }[];
  deletes: string[];
}

function createFakeRepository(now: () => Date = () => new Date()): FakeRepository {
  const accounts = new Map<string, GoogleAccountRecord>();
  const states = new Map<string, OAuthStateRecord>();
  const updates: { userId: string; data: GoogleAccountTokenUpdate }[] = [];
  const deletes: string[] = [];
  let sequence = 0;

  return {
    accounts,
    states,
    updates,
    deletes,

    async findAccountByUserId(userId) {
      return accounts.get(userId) ?? null;
    },

    async upsertAccount(input) {
      const existing = accounts.get(input.userId);
      const record: GoogleAccountRecord = {
        id: existing?.id ?? `account-${++sequence}`,
        userId: input.userId,
        googleUserId: input.googleUserId ?? existing?.googleUserId ?? null,
        email: input.email ?? existing?.email ?? null,
        accessTokenEnc: input.accessTokenEnc ?? existing?.accessTokenEnc ?? null,
        refreshTokenEnc: input.refreshTokenEnc ?? existing?.refreshTokenEnc ?? null,
        scope: input.scope ?? existing?.scope ?? null,
        tokenExpiresAt: input.tokenExpiresAt ?? existing?.tokenExpiresAt ?? null,
      };
      accounts.set(record.userId, record);
      return record;
    },

    async updateAccountTokens(userId, data) {
      const existing = accounts.get(userId);
      if (!existing) throw new Error('account not found');
      updates.push({ userId, data });
      const record: GoogleAccountRecord = {
        ...existing,
        accessTokenEnc: data.accessTokenEnc,
        refreshTokenEnc: data.refreshTokenEnc ?? existing.refreshTokenEnc,
        scope: data.scope ?? existing.scope,
        tokenExpiresAt: data.tokenExpiresAt,
      };
      accounts.set(userId, record);
      return record;
    },

    async deleteAccount(userId) {
      deletes.push(userId);
      accounts.delete(userId);
    },

    async createOAuthState(input) {
      const record: OAuthStateRecord = { id: `state-${++sequence}`, createdAt: now(), ...input };
      states.set(record.state, record);
      return record;
    },

    async consumeOAuthState(state) {
      const record = states.get(state);
      if (!record) return null;
      states.delete(state);
      return record;
    },

    async deleteExpiredOAuthStates(at) {
      let count = 0;
      for (const [key, record] of states) {
        if (record.expiresAt.getTime() <= at.getTime()) {
          states.delete(key);
          count += 1;
        }
      }
      return count;
    },
  };
}

interface FakeOAuth extends GoogleOAuthClient {
  exchanged: { code: string; codeVerifier: string }[];
  refreshed: string[];
  revoked: string[];
}

function createFakeOAuth(overrides: Partial<GoogleOAuthClient> = {}): FakeOAuth {
  const exchanged: { code: string; codeVerifier: string }[] = [];
  const refreshed: string[] = [];
  const revoked: string[] = [];
  return {
    exchanged,
    refreshed,
    revoked,
    isConfigured: () => true,
    buildAuthorizationUrl: ({ state, codeChallenge }) =>
      `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}&code_challenge=${encodeURIComponent(codeChallenge)}`,
    async exchangeCode(input) {
      exchanged.push(input);
      return {
        accessToken: 'ya29.access-token',
        refreshToken: '1//refresh-token',
        expiresInSeconds: 3600,
        scope: GOOGLE_OAUTH_SCOPES.join(' '),
      };
    },
    async refreshAccessToken(refreshToken) {
      refreshed.push(refreshToken);
      return { accessToken: 'ya29.renewed-token', expiresInSeconds: 3600 };
    },
    async revokeToken(token) {
      revoked.push(token);
    },
    async getUserInfo() {
      return { sub: 'google-user-1', email: 'pessoa@gmail.com' };
    },
    ...overrides,
  };
}

interface FakeYouTube extends YouTubeApiClient {
  subscriptionCalls: { accessToken: string; options: YoutubeListOptions }[];
  playlistCalls: { accessToken: string; options: YoutubeListOptions }[];
}

function createFakeYouTube(handlers: Partial<YouTubeApiClient> = {}): FakeYouTube {
  const subscriptionCalls: { accessToken: string; options: YoutubeListOptions }[] = [];
  const playlistCalls: { accessToken: string; options: YoutubeListOptions }[] = [];
  return {
    subscriptionCalls,
    playlistCalls,
    async listSubscriptions(accessToken, options) {
      subscriptionCalls.push({ accessToken, options });
      if (handlers.listSubscriptions) return handlers.listSubscriptions(accessToken, options);
      return {
        items: [{ channelId: 'UC1', title: 'Canal 1', description: 'desc', thumbnailUrl: 'https://img/1.jpg' }],
        nextPageToken: 'next-1',
      };
    },
    async listPlaylists(accessToken, options) {
      playlistCalls.push({ accessToken, options });
      if (handlers.listPlaylists) return handlers.listPlaylists(accessToken, options);
      return { items: [{ id: 'PL1', title: 'Playlist 1', itemCount: 3 }], nextPageToken: null };
    },
  };
}

function buildService(
  overrides: {
    config?: GoogleOAuthSettings;
    repository?: FakeRepository;
    oauth?: FakeOAuth;
    youtube?: FakeYouTube;
    now?: () => Date;
  } = {},
) {
  const repository = overrides.repository ?? createFakeRepository(overrides.now);
  const oauth = overrides.oauth ?? createFakeOAuth();
  const youtube = overrides.youtube ?? createFakeYouTube();
  const config = overrides.config ?? CONFIG;
  const service = createGoogleService({
    repository,
    oauth,
    youtube,
    cipher: createTokenCipher(config.tokenEncryptionKey),
    config,
    ...(overrides.now ? { now: overrides.now } : {}),
  });
  return { service, repository, oauth, youtube, config };
}

describe('google config (Zod)', () => {
  const base = { DATABASE_URL: 'postgresql://user:pass@localhost:5432/db', JWT_ACCESS_SECRET: 'x'.repeat(48) };

  it('aceita a chave de 32 bytes em hex e o deep link do app', () => {
    const config = loadConfig({
      ...base,
      GOOGLE_TOKEN_ENCRYPTION_KEY: 'ab'.repeat(32),
      APP_OAUTH_REDIRECT: 'mind://oauth/google',
    });
    expect(config.googleOAuth.tokenEncryptionKey).toBe('ab'.repeat(32));
    expect(config.googleOAuth.appRedirectUri).toBe('mind://oauth/google');
  });

  it('rejeita chave que não tem 64 caracteres hex', () => {
    expect(() => loadConfig({ ...base, GOOGLE_TOKEN_ENCRYPTION_KEY: 'abc' })).toThrowError(ConfigError);
    expect(() => loadConfig({ ...base, GOOGLE_TOKEN_ENCRYPTION_KEY: 'z'.repeat(64) })).toThrowError(ConfigError);
  });

  it('trata string vazia como não configurada', () => {
    const config = loadConfig({
      ...base,
      GOOGLE_OAUTH_CLIENT_ID: '',
      GOOGLE_TOKEN_ENCRYPTION_KEY: '  ',
      APP_OAUTH_REDIRECT: '',
    });
    expect(config.googleOAuth).toEqual({});
  });
});

describe('google service: connect', () => {
  it('monta a URL com state, PKCE S256, escopos e parâmetros offline', async () => {
    const fetchMock = vi.fn();
    const oauth = createGoogleOAuthClient({ config: CONFIG, fetchImpl: fetchMock as unknown as typeof fetch });
    const now = () => new Date('2026-12-17T12:00:00Z');
    const { service, repository } = buildService({ oauth: oauth as unknown as FakeOAuth, now });

    const { url } = await service.connect('user-1');
    const parsed = new URL(url);

    expect(`${parsed.origin}${parsed.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(parsed.searchParams.get('client_id')).toBe(CONFIG.clientId);
    expect(parsed.searchParams.get('redirect_uri')).toBe(CONFIG.redirectUri);
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.get('access_type')).toBe('offline');
    expect(parsed.searchParams.get('prompt')).toBe('consent');
    expect(parsed.searchParams.get('include_granted_scopes')).toBe('true');
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
    expect(parsed.searchParams.get('scope')?.split(' ')).toEqual([...GOOGLE_OAUTH_SCOPES]);
    expect(parsed.searchParams.has('client_secret')).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();

    const state = parsed.searchParams.get('state');
    expect(state).toBeTruthy();
    const stored = repository.states.get(state ?? '');
    expect(stored).toBeDefined();
    expect(stored?.userId).toBe('user-1');
    expect((stored?.expiresAt.getTime() ?? 0) - (stored?.createdAt.getTime() ?? 0)).toBe(GOOGLE_STATE_TTL_MS);
    expect(stored?.codeVerifier.length).toBeGreaterThanOrEqual(43);

    const expectedChallenge = createHash('sha256').update(stored?.codeVerifier ?? '').digest('base64url');
    expect(parsed.searchParams.get('code_challenge')).toBe(expectedChallenge);
  });

  it('limpa states expirados antes de criar um novo', async () => {
    const { service, repository } = buildService();
    await repository.createOAuthState({
      state: 'old-state',
      userId: 'user-1',
      codeVerifier: 'verifier',
      expiresAt: new Date(Date.now() - 1000),
    });

    await service.connect('user-1');
    expect(repository.states.has('old-state')).toBe(false);
    expect(repository.states.size).toBe(1);
  });

  it('sem configuração responde 503 google_not_configured com setupHint', async () => {
    const { service } = buildService({ config: {} });
    await expect(service.connect('user-1')).rejects.toMatchObject({
      statusCode: 503,
      code: 'google_not_configured',
      details: { setupHint: expect.stringContaining('GOOGLE_OAUTH_CLIENT_ID') },
    });
  });

  it('sem GOOGLE_TOKEN_ENCRYPTION_KEY aponta a variável específica', async () => {
    const { service } = buildService({
      config: {
        clientId: 'id',
        clientSecret: 'secret',
        redirectUri: 'http://localhost:3000/v1/google/callback',
        appRedirectUri: 'mind://oauth/google',
      },
    });
    await expect(service.connect('user-1')).rejects.toMatchObject({
      code: 'google_not_configured',
      details: { setupHint: expect.stringContaining('GOOGLE_TOKEN_ENCRYPTION_KEY') },
    });
  });
});

describe('google service: callback', () => {
  it('troca o código e salva os tokens criptografados', async () => {
    const { service, repository, oauth } = buildService();
    const { url } = await service.connect('user-1');
    const state = new URL(url).searchParams.get('state') ?? '';
    const verifier = repository.states.get(state)?.codeVerifier;

    const result = await service.callback({ state, code: 'auth-code-1' });
    expect(result).toEqual({ redirectUrl: REDIRECT_OK });

    const account = repository.accounts.get('user-1');
    expect(account).toBeDefined();
    expect(account?.accessTokenEnc).toMatch(/^v1:/);
    expect(account?.accessTokenEnc).not.toContain('ya29.access-token');
    expect(account?.refreshTokenEnc).not.toContain('1//refresh-token');
    expect(account?.email).toBe('pessoa@gmail.com');
    expect(account?.googleUserId).toBe('google-user-1');
    expect(account?.scope).toContain('https://www.googleapis.com/auth/youtube.readonly');
    expect(account?.tokenExpiresAt).toBeInstanceOf(Date);

    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    expect(cipher.decrypt(account?.accessTokenEnc ?? '')).toBe('ya29.access-token');
    expect(cipher.decrypt(account?.refreshTokenEnc ?? '')).toBe('1//refresh-token');

    // The state was consumed before the exchange and used its stored verifier.
    expect(repository.states.size).toBe(0);
    expect(oauth.exchanged).toEqual([{ code: 'auth-code-1', codeVerifier: verifier }]);
  });

  it('state desconhecido não troca código', async () => {
    const { service, oauth } = buildService();
    const result = await service.callback({ state: 'never-issued', code: 'auth-code' });
    expect(result.redirectUrl).toBe(redirectError('invalid_state'));
    expect(oauth.exchanged).toHaveLength(0);
  });

  it('state expirado falha e é consumido', async () => {
    let current = new Date('2026-12-17T12:00:00Z');
    const now = () => current;
    const { service, repository, oauth } = buildService({ now });
    await service.connect('user-1');
    const state = [...repository.states.keys()][0] ?? '';

    current = new Date(current.getTime() + GOOGLE_STATE_TTL_MS + 1);
    const result = await service.callback({ state, code: 'auth-code' });
    expect(result.redirectUrl).toBe(redirectError('state_expired'));
    expect(repository.states.size).toBe(0);
    expect(oauth.exchanged).toHaveLength(0);
  });

  it('state é de uso único: a segunda tentativa falha', async () => {
    const { service, oauth } = buildService();
    const { url } = await service.connect('user-1');
    const state = new URL(url).searchParams.get('state') ?? '';

    expect((await service.callback({ state, code: 'code-1' })).redirectUrl).toBe(REDIRECT_OK);
    expect((await service.callback({ state, code: 'code-1' })).redirectUrl).toBe(redirectError('invalid_state'));
    expect(oauth.exchanged).toHaveLength(1);
  });

  it('erro do Google redireciona com reason sanitizado', async () => {
    const { service } = buildService();
    const { url } = await service.connect('user-1');
    const state = new URL(url).searchParams.get('state') ?? '';

    const denied = await service.callback({ state, error: 'access_denied' });
    expect(denied.redirectUrl).toBe(redirectError('access_denied'));

    const second = await service.connect('user-1');
    const secondState = new URL(second.url).searchParams.get('state') ?? '';
    const weird = await service.callback({ state: secondState, error: 'javascript:alert(1)' });
    expect(weird.redirectUrl).toBe(redirectError('oauth_error'));
    expect(weird.redirectUrl).not.toContain('javascript');
  });

  it('falha na troca do código redireciona exchange_failed sem vazar tokens', async () => {
    const oauth = createFakeOAuth({
      exchangeCode: async () => {
        throw new GoogleOAuthError('invalid_grant', 'Bad Request');
      },
    });
    const { service, repository } = buildService({ oauth });
    const { url } = await service.connect('user-1');
    const state = new URL(url).searchParams.get('state') ?? '';

    const result = await service.callback({ state, code: 'bad-code' });
    expect(result.redirectUrl).toBe(redirectError('exchange_failed'));
    expect(repository.accounts.size).toBe(0);
  });

  it('sem APP_OAUTH_REDIRECT devolve HTML em vez de redirecionar', async () => {
    const { service } = buildService({ config: { ...CONFIG, appRedirectUri: undefined } });
    const result = await service.callback({ state: 'unknown', code: 'x' });
    expect(result.redirectUrl).toBeUndefined();
    expect(result.html).toContain('inválida');
  });
});

describe('google service: status', () => {
  it('reporta configuração ausente e não conectado', async () => {
    const { service } = buildService({ config: {} });
    await expect(service.status('user-1')).resolves.toMatchObject({
      configured: false,
      connected: false,
      setupRequired: { envVar: 'GOOGLE_OAUTH_CLIENT_ID' },
    });
  });

  it('depois do callback mostra conectado com email, escopos e expiração', async () => {
    const { service } = buildService();
    const { url } = await service.connect('user-1');
    const state = new URL(url).searchParams.get('state') ?? '';
    await service.callback({ state, code: 'code' });

    const status = await service.status('user-1');
    expect(status.configured).toBe(true);
    expect(status.connected).toBe(true);
    expect(status.email).toBe('pessoa@gmail.com');
    expect(status.scopes).toContain('https://www.googleapis.com/auth/youtube.readonly');
    expect(typeof status.expiresAt).toBe('string');
    expect(status.setupRequired).toBeUndefined();
  });
});

describe('google service: subscriptions e playlists', () => {
  it('sem conexão responde 409 google_not_connected', async () => {
    const { service } = buildService();
    await expect(service.subscriptions('user-1', { limit: 10 })).rejects.toMatchObject({
      statusCode: 409,
      code: 'google_not_connected',
    });
    await expect(service.playlists('user-1', { limit: 10 })).rejects.toMatchObject({
      statusCode: 409,
      code: 'google_not_connected',
    });
  });

  it('mapeia a página oficial de inscrições', async () => {
    const { service, repository } = buildService();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: createTokenCipher(CONFIG.tokenEncryptionKey).encrypt('ya29.valid'),
    });

    const page = await service.subscriptions('user-1', { limit: 5, pageToken: 'p2' });
    expect(page).toEqual({
      items: [{ channelId: 'UC1', title: 'Canal 1', description: 'desc', thumbnailUrl: 'https://img/1.jpg' }],
      nextPageToken: 'next-1',
    });
  });

  it('mapeia a página oficial de playlists', async () => {
    const { service, repository } = buildService();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: createTokenCipher(CONFIG.tokenEncryptionKey).encrypt('ya29.valid'),
    });

    const page = await service.playlists('user-1', { limit: 5 });
    expect(page).toEqual({ items: [{ id: 'PL1', title: 'Playlist 1', itemCount: 3 }], nextPageToken: null });
  });

  it('renova o access token expirado antes de chamar o YouTube', async () => {
    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    const repository = createFakeRepository();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: cipher.encrypt('ya29.expired'),
      refreshTokenEnc: cipher.encrypt('1//refresh-token'),
      tokenExpiresAt: new Date(Date.now() - 60_000),
    });
    const { service, oauth, youtube } = buildService({ repository });

    await service.subscriptions('user-1', { limit: 10 });

    expect(oauth.refreshed).toEqual(['1//refresh-token']);
    expect(repository.updates).toHaveLength(1);
    expect(repository.updates[0]?.data.accessTokenEnc).toMatch(/^v1:/);
    expect(youtube.subscriptionCalls[0]?.accessToken).toBe('ya29.renewed-token');
  });

  it('em 401 do YouTube renova uma vez e repete a chamada', async () => {
    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    const repository = createFakeRepository();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: cipher.encrypt('ya29.stale'),
      refreshTokenEnc: cipher.encrypt('1//refresh-token'),
    });
    let calls = 0;
    const youtube = createFakeYouTube({
      async listSubscriptions() {
        calls += 1;
        if (calls === 1) throw new GoogleApiError('Unauthorized', 401, 'authError');
        return { items: [], nextPageToken: null };
      },
    });
    const { service, oauth } = buildService({ repository, youtube });

    await expect(service.subscriptions('user-1', { limit: 10 })).resolves.toEqual({
      items: [],
      nextPageToken: null,
    });
    expect(oauth.refreshed).toHaveLength(1);
    expect(calls).toBe(2);
  });

  it('em 401 persistente responde 502 google_upstream_error', async () => {
    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    const repository = createFakeRepository();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: cipher.encrypt('ya29.stale'),
      refreshTokenEnc: cipher.encrypt('1//refresh-token'),
    });
    const youtube = createFakeYouTube({
      async listSubscriptions() {
        throw new GoogleApiError('Unauthorized', 401, 'authError');
      },
    });
    const { service } = buildService({ repository, youtube });

    await expect(service.subscriptions('user-1', { limit: 10 })).rejects.toMatchObject({
      statusCode: 502,
      code: 'google_upstream_error',
    });
  });

  it('invalid_grant ao renovar apaga a conexão e responde 409', async () => {
    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    const repository = createFakeRepository();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: cipher.encrypt('ya29.expired'),
      refreshTokenEnc: cipher.encrypt('1//dead-token'),
      tokenExpiresAt: new Date(Date.now() - 60_000),
    });
    const oauth = createFakeOAuth({
      refreshAccessToken: async () => {
        throw new GoogleOAuthError('invalid_grant', 'Token has been expired or revoked.');
      },
    });
    const { service } = buildService({ repository, oauth });

    await expect(service.subscriptions('user-1', { limit: 10 })).rejects.toMatchObject({
      statusCode: 409,
      code: 'google_not_connected',
    });
    expect(repository.accounts.size).toBe(0);
  });
});

describe('google service: isolamento e desconexão', () => {
  it('o callback grava apenas no usuário dono do state', async () => {
    const { service, repository } = buildService();
    const first = await service.connect('user-a');
    const second = await service.connect('user-b');
    const stateA = new URL(first.url).searchParams.get('state') ?? '';

    await service.callback({ state: stateA, code: 'code-a' });
    expect(repository.accounts.has('user-a')).toBe(true);
    expect(repository.accounts.has('user-b')).toBe(false);

    // user-b's pending state is untouched by user-a's callback.
    const stateB = new URL(second.url).searchParams.get('state') ?? '';
    expect(repository.states.has(stateB)).toBe(true);
    await expect(service.subscriptions('user-b', { limit: 10 })).rejects.toMatchObject({
      code: 'google_not_connected',
    });
  });

  it('DELETE revoga o token no Google e apaga o registro', async () => {
    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    const repository = createFakeRepository();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: cipher.encrypt('ya29.access'),
      refreshTokenEnc: cipher.encrypt('1//refresh'),
    });
    const { service, oauth } = buildService({ repository });

    await service.disconnect('user-1');
    expect(oauth.revoked).toEqual(['1//refresh']);
    expect(repository.accounts.has('user-1')).toBe(false);
  });

  it('mesmo se a revogação falhar, o registro local é apagado', async () => {
    const cipher = createTokenCipher(CONFIG.tokenEncryptionKey);
    const repository = createFakeRepository();
    await repository.upsertAccount({
      userId: 'user-1',
      accessTokenEnc: cipher.encrypt('ya29.access'),
    });
    const oauth = createFakeOAuth({
      revokeToken: async () => {
        throw new Error('Google fora do ar');
      },
    });
    const { service } = buildService({ repository, youtube: createFakeYouTube(), oauth });

    await expect(service.disconnect('user-1')).resolves.toBeUndefined();
    expect(repository.accounts.has('user-1')).toBe(false);
  });

  it('desconectar sem conexão é idempotente', async () => {
    const { service, oauth } = buildService();
    await service.disconnect('user-1');
    expect(oauth.revoked).toHaveLength(0);
  });
});

describe('youtube client: mapeamento da resposta oficial', () => {
  it('subscriptions envia mine/part/maxResults e mapeia os itens', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          nextPageToken: 'page-2',
          items: [
            {
              snippet: {
                title: 'Canal X',
                description: 'sobre X',
                resourceId: { channelId: 'UC123' },
                thumbnails: { high: { url: 'https://img/h.jpg' } },
              },
            },
            { snippet: { title: 'Sem resourceId' } },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    const client = createYouTubeApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });

    const page = await client.listSubscriptions('ya29.token', { limit: 5, pageToken: 'page-1' });
    expect(page).toEqual({
      items: [{ channelId: 'UC123', title: 'Canal X', description: 'sobre X', thumbnailUrl: 'https://img/h.jpg' }],
      nextPageToken: 'page-2',
    });

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(`${calledUrl.origin}${calledUrl.pathname}`).toBe('https://www.googleapis.com/youtube/v3/subscriptions');
    expect(calledUrl.searchParams.get('mine')).toBe('true');
    expect(calledUrl.searchParams.get('part')).toBe('snippet');
    expect(calledUrl.searchParams.get('maxResults')).toBe('5');
    expect(calledUrl.searchParams.get('pageToken')).toBe('page-1');
    expect((calledInit.headers as Record<string, string>).authorization).toBe('Bearer ya29.token');
  });

  it('playlists usa part=snippet,contentDetails e contentDetails.itemCount', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: 'PL123',
              snippet: { title: 'Curso', description: 'tudo', thumbnails: { medium: { url: 'https://img/m.jpg' } } },
              contentDetails: { itemCount: 12 },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    const client = createYouTubeApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });

    const page = await client.listPlaylists('ya29.token', { limit: 50 });
    expect(page).toEqual({
      items: [{ id: 'PL123', title: 'Curso', description: 'tudo', itemCount: 12, thumbnailUrl: 'https://img/m.jpg' }],
      nextPageToken: null,
    });
    const [calledUrl] = fetchMock.mock.calls[0] as unknown as [URL];
    expect(calledUrl.searchParams.get('part')).toBe('snippet,contentDetails');
  });

  it('converte erro HTTP do YouTube em GoogleApiError com status e reason', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { message: 'Quota exceeded', errors: [{ reason: 'quotaExceeded' }] } }),
        { status: 403, headers: { 'content-type': 'application/json' } },
      ),
    );
    const client = createYouTubeApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });

    await expect(client.listSubscriptions('ya29.token', { limit: 5 })).rejects.toMatchObject({
      name: 'GoogleApiError',
      statusCode: 403,
      reason: 'quotaExceeded',
    });
  });
});
