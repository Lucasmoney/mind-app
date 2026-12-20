import { createHash } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { loadConfig, type GoogleOAuthSettings } from '../../src/config.js';
import { AppError } from '../../src/lib/errors.js';
import { registerAuth } from '../../src/plugins/auth.js';
import {
  createGoogleOAuthClient,
  GoogleApiError,
  type GoogleOAuthClient,
  type YouTubeApiClient,
} from '../../src/modules/google/google.client.js';
import { createTokenCipher } from '../../src/modules/google/token-cipher.js';
import type {
  YoutubeOAuthAccountRecord,
  YoutubeOAuthRepository,
  YoutubeOAuthStateRecord,
} from '../../src/modules/youtube-oauth/youtube-oauth.repository.js';
import {
  createYoutubeOAuthService,
  YOUTUBE_READONLY_SCOPE,
} from '../../src/modules/youtube-oauth/youtube-oauth.service.js';
import { youtubeOAuthRoutes } from '../../src/modules/youtube-oauth/youtube-oauth.routes.js';

const OAUTH_CONFIG: GoogleOAuthSettings = {
  clientId: 'yt-client-id.apps.googleusercontent.com',
  clientSecret: 'yt-client-secret',
  redirectUri: 'http://localhost:3000/v1/integrations/youtube/callback',
  tokenEncryptionKey: 'cd'.repeat(32),
};

function createFakeRepo() {
  const accounts = new Map<string, YoutubeOAuthAccountRecord>();
  const states = new Map<string, YoutubeOAuthStateRecord>();
  let seq = 0;

  const repo: YoutubeOAuthRepository & {
    accounts: Map<string, YoutubeOAuthAccountRecord>;
    states: Map<string, YoutubeOAuthStateRecord>;
  } = {
    accounts,
    states,
    async findAccountByUserId(userId) {
      return accounts.get(userId) ?? null;
    },
    async upsertAccount(input) {
      const existing = accounts.get(input.userId);
      const record: YoutubeOAuthAccountRecord = {
        id: existing?.id ?? `acc-${++seq}`,
        userId: input.userId,
        googleUserId: input.googleUserId ?? existing?.googleUserId ?? null,
        email: input.email ?? existing?.email ?? null,
        accessTokenEnc: input.accessTokenEnc ?? existing?.accessTokenEnc ?? null,
        refreshTokenEnc: input.refreshTokenEnc ?? existing?.refreshTokenEnc ?? null,
        scope: input.scope ?? existing?.scope ?? null,
        tokenExpiresAt: input.tokenExpiresAt ?? existing?.tokenExpiresAt ?? null,
      };
      accounts.set(input.userId, record);
      return record;
    },
    async updateAccountTokens(userId, data) {
      const existing = accounts.get(userId);
      if (!existing) throw new Error('missing account');
      const updated: YoutubeOAuthAccountRecord = {
        ...existing,
        accessTokenEnc: data.accessTokenEnc,
        refreshTokenEnc: data.refreshTokenEnc ?? existing.refreshTokenEnc,
        scope: data.scope ?? existing.scope,
        tokenExpiresAt: data.tokenExpiresAt,
      };
      accounts.set(userId, updated);
      return updated;
    },
    async deleteAccount(userId) {
      accounts.delete(userId);
    },
    async createOAuthState(input) {
      const record: YoutubeOAuthStateRecord = {
        id: `state-${++seq}`,
        createdAt: new Date(),
        ...input,
      };
      states.set(input.state, record);
      return record;
    },
    async consumeOAuthState(state) {
      const record = states.get(state) ?? null;
      if (record) states.delete(state);
      return record;
    },
    async deleteExpiredOAuthStates(now) {
      let count = 0;
      for (const [k, v] of states) {
        if (v.expiresAt.getTime() <= now.getTime()) {
          states.delete(k);
          count += 1;
        }
      }
      return count;
    },
  };
  return repo;
}

function createFakeOAuth(overrides: Partial<GoogleOAuthClient> = {}): GoogleOAuthClient {
  return {
    isConfigured: () => true,
    buildAuthorizationUrl: ({ state, codeChallenge, scopes }) => {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.searchParams.set('state', state);
      url.searchParams.set('code_challenge', codeChallenge);
      url.searchParams.set('scope', (scopes ?? []).join(' '));
      return url.toString();
    },
    exchangeCode: vi.fn(async () => ({
      accessToken: 'ya29.yt-access',
      refreshToken: '1//yt-refresh',
      expiresInSeconds: 3600,
      scope: YOUTUBE_READONLY_SCOPE,
    })),
    refreshAccessToken: vi.fn(async () => ({
      accessToken: 'ya29.yt-renewed',
      expiresInSeconds: 3600,
    })),
    revokeToken: vi.fn(async () => undefined),
    getUserInfo: vi.fn(async () => ({ sub: 'sub-1', email: 'user@mind.dev' })),
    ...overrides,
  };
}

function createFakeYoutube(overrides: Partial<YouTubeApiClient> = {}): YouTubeApiClient {
  return {
    listSubscriptions: vi.fn(async (_token, opts) => ({
      items: [{ channelId: 'UC-1', title: 'Canal 1' }],
      nextPageToken: opts.pageToken ? 'SUB_PAGE_3' : 'SUB_PAGE_2',
    })),
    listPlaylists: vi.fn(async (_token, opts) => ({
      items: [{ id: 'PL-1', title: 'Estudos', itemCount: 5 }],
      nextPageToken: opts.pageToken ? null : 'PL_PAGE_2',
    })),
    ...overrides,
  };
}

describe('youtube-oauth service (/v1/integrations/youtube)', () => {
  it('returns 503 with setupHint from authUrl when clientId is missing', async () => {
    const service = createYoutubeOAuthService({
      repository: createFakeRepo(),
      oauth: createFakeOAuth(),
      youtube: createFakeYoutube(),
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: {},
    });

    await expect(service.authUrl('user-1')).rejects.toMatchObject({
      statusCode: 503,
      code: 'youtube_oauth_not_configured',
      details: { setupHint: expect.stringContaining('GOOGLE_OAUTH_CLIENT_ID') },
    });
  });

  it('builds authUrl with minimal youtube.readonly scope and PKCE S256', async () => {
    const repo = createFakeRepo();
    const oauth = createGoogleOAuthClient({ config: OAUTH_CONFIG, fetchImpl: vi.fn() as unknown as typeof fetch });
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth,
      youtube: createFakeYoutube(),
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    const result = await service.authUrl('user-1');
    const url = new URL(result.url);

    expect(result.scopes).toEqual([YOUTUBE_READONLY_SCOPE]);
    expect(url.searchParams.get('scope')).toBe(YOUTUBE_READONLY_SCOPE);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');

    const stored = repo.states.get(result.state);
    expect(stored?.userId).toBe('user-1');
    const expectedChallenge = createHash('sha256').update(stored!.codeVerifier).digest('base64url');
    expect(url.searchParams.get('code_challenge')).toBe(expectedChallenge);
  });

  it('exchanges code, encrypts tokens with AES-256-GCM, and never leaks tokens', async () => {
    const repo = createFakeRepo();
    const oauth = createFakeOAuth();
    const cipher = createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey);
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth,
      youtube: createFakeYoutube(),
      cipher,
      config: OAUTH_CONFIG,
    });

    const { state } = await service.authUrl('user-1');
    const exchanged = await service.exchange('user-1', { code: 'auth-code-123', state });

    expect(exchanged.connected).toBe(true);
    expect(exchanged.scopes).toEqual([YOUTUBE_READONLY_SCOPE]);
    expect(JSON.stringify(exchanged)).not.toContain('ya29.yt-access');
    expect(JSON.stringify(exchanged)).not.toContain('1//yt-refresh');

    const stored = repo.accounts.get('user-1');
    expect(stored?.accessTokenEnc).toMatch(/^v1:/);
    expect(stored?.refreshTokenEnc).toMatch(/^v1:/);
    expect(cipher.decrypt(stored!.accessTokenEnc!)).toBe('ya29.yt-access');
    expect(cipher.decrypt(stored!.refreshTokenEnc!)).toBe('1//yt-refresh');
    expect(repo.states.size).toBe(0);
  });

  it('rejects state belonging to another user and single-use replay', async () => {
    const repo = createFakeRepo();
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth: createFakeOAuth(),
      youtube: createFakeYoutube(),
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    const { state } = await service.authUrl('user-a');
    await expect(service.exchange('user-b', { code: 'c', state })).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.exchange('user-a', { code: 'c', state })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('lists subscriptions and playlists with pageToken, refreshes on 401, and disconnects cleanly', async () => {
    const repo = createFakeRepo();
    const oauth = createFakeOAuth();
    let subAttempts = 0;
    const youtube = createFakeYoutube({
      listSubscriptions: vi.fn(async (token, opts) => {
        subAttempts += 1;
        if (subAttempts === 1) throw new GoogleApiError('Unauthorized', 401, 'authError');
        return {
          items: [{ channelId: 'UC-99', title: `Canal (${token})` }],
          nextPageToken: opts.pageToken ? 'NEXT_2' : 'NEXT_1',
        };
      }),
    });
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth,
      youtube,
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    const { state } = await service.authUrl('user-1');
    await service.exchange('user-1', { code: 'c1', state });

    const subs = await service.subscriptions('user-1', { limit: 25, pageToken: 'P1' });
    expect(subs.nextPageToken).toBe('NEXT_2');
    expect(subs.items[0]?.title).toContain('ya29.yt-renewed');

    const pls = await service.playlists('user-1', { limit: 25 });
    expect(pls.items[0]?.id).toBe('PL-1');
    expect(pls.nextPageToken).toBe('PL_PAGE_2');

    const disconnected = await service.disconnect('user-1');
    expect(disconnected).toEqual({ disconnected: true });
    expect(oauth.revokeToken).toHaveBeenCalled();
    expect(repo.accounts.has('user-1')).toBe(false);
  });

  it('mounts authenticated routes at /v1/integrations/youtube and requires auth', async () => {
    const app = Fastify();
    app.setErrorHandler((err, _req, reply) => {
      if (err instanceof AppError) {
        return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message, details: err.details } });
      }
      return reply.status(500).send({ error: { code: 'internal_error' } });
    });
    const config = loadConfig({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      JWT_ACCESS_SECRET: 'x'.repeat(48),
      NODE_ENV: 'test',
    });
    await registerAuth(app, config);

    const fakePrisma = {
      googleAccount: {
        findUnique: vi.fn(async () => null),
        upsert: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(async () => ({ count: 0 })),
      },
      oAuthState: {
        create: vi.fn(),
        delete: vi.fn(),
        deleteMany: vi.fn(async () => ({ count: 0 })),
      },
    };
    await app.register(youtubeOAuthRoutes, {
      prefix: '/v1/integrations/youtube',
      prisma: fakePrisma as never,
      config,
    });
    await app.ready();

    for (const [method, url] of [
      ['GET', '/v1/integrations/youtube/status'],
      ['GET', '/v1/integrations/youtube/auth-url'],
      ['POST', '/v1/integrations/youtube/exchange'],
      ['DELETE', '/v1/integrations/youtube/disconnect'],
      ['GET', '/v1/integrations/youtube/subscriptions'],
      ['GET', '/v1/integrations/youtube/playlists'],
    ] as const) {
      const res = await app.inject({ method, url });
      expect(res.statusCode, `${method} ${url}`).toBe(401);
    }

    const token = app.jwt.sign({ sub: 'user-1', email: 'u@mind.dev' });
    const statusRes = await app.inject({
      method: 'GET',
      url: '/v1/integrations/youtube/status',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.json()).toMatchObject({
      configured: false,
      connected: false,
      scope: YOUTUBE_READONLY_SCOPE,
      setupRequired: { envVar: 'GOOGLE_OAUTH_CLIENT_ID' },
    });

    const authUrlRes = await app.inject({
      method: 'GET',
      url: '/v1/integrations/youtube/auth-url',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(authUrlRes.statusCode).toBe(503);
    expect(authUrlRes.json().error.details.setupHint).toContain('GOOGLE_OAUTH_CLIENT_ID');

    await app.close();
  });
});
