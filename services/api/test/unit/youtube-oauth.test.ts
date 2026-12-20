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
import type {
  YoutubeOAuthTranscriptUpsert,
  YoutubeOAuthVideoRecord,
} from '../../src/modules/youtube-oauth/youtube-oauth.repository.js';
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
  const videos = new Map<string, YoutubeOAuthVideoRecord>();
  const transcripts = new Map<string, YoutubeOAuthTranscriptUpsert>();
  let seq = 0;

  const repo: YoutubeOAuthRepository & {
    accounts: Map<string, YoutubeOAuthAccountRecord>;
    states: Map<string, YoutubeOAuthStateRecord>;
    videos: Map<string, YoutubeOAuthVideoRecord>;
    transcripts: Map<string, YoutubeOAuthTranscriptUpsert>;
  } = {
    accounts,
    states,
    videos,
    transcripts,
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
    async findVideoByIdOrYoutubeId(idOrYoutubeId) {
      for (const video of videos.values()) {
        if (video.id === idOrYoutubeId || video.youtubeId === idOrYoutubeId) {
          return video;
        }
      }
      return null;
    },
    async upsertOfficialTranscript(input) {
      transcripts.set(`${input.userId}:${input.videoId}`, input);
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
    listCaptions: vi.fn(async () => [{ id: 'cap-1', language: 'pt', trackKind: 'standard', isDraft: false }]),
    downloadCaption: vi.fn(
      async () => `1\n00:00:01,000 --> 00:00:04,500\nOlá mundo\n\n2\n00:00:05,000 --> 00:00:08,000\nSegunda linha.\n`,
    ),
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
      ['POST', '/v1/integrations/youtube/captions/abc123'],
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

  it('downloads official captions (captions.list + captions.download SRT), parses segments, and persists transcript if video exists', async () => {
    const repo = createFakeRepo();
    repo.videos.set('vid-db-1', { id: 'vid-db-1', youtubeId: 'yt-own-123' });
    const youtube = createFakeYoutube({
      listCaptions: vi.fn(async () => [
        { id: 'cap-asr', language: 'pt', trackKind: 'ASR', isDraft: false },
        { id: 'cap-std', language: 'pt', trackKind: 'standard', isDraft: false },
      ]),
      downloadCaption: vi.fn(
        async () => `1\n00:00:01,000 --> 00:00:03,500\nPrimeira fala.\n\n2\n00:00:04,000 --> 00:00:07,000\nSegunda fala.\n`,
      ),
    });
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth: createFakeOAuth(),
      youtube,
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    const { state } = await service.authUrl('user-1');
    await service.exchange('user-1', { code: 'c1', state });

    const res = await service.captions('user-1', { videoId: 'yt-own-123' });
    expect(youtube.listCaptions).toHaveBeenCalledWith('ya29.yt-access', 'yt-own-123');
    expect(youtube.downloadCaption).toHaveBeenCalledWith('ya29.yt-access', 'cap-std');
    expect(res).toEqual({
      videoId: 'yt-own-123',
      language: 'pt',
      source: 'youtube_official_oauth',
      segments: [
        { startSeconds: 1, endSeconds: 3.5, text: 'Primeira fala.' },
        { startSeconds: 4, endSeconds: 7, text: 'Segunda fala.' },
      ],
    });
    expect(repo.transcripts.get('user-1:vid-db-1')).toEqual({
      userId: 'user-1',
      videoId: 'vid-db-1',
      language: 'pt',
      segments: res.segments,
    });
  });

  it('returns 422 captions_forbidden_third_party with honest message when YouTube returns 403', async () => {
    const repo = createFakeRepo();
    const youtube = createFakeYoutube({
      downloadCaption: vi.fn(async () => {
        throw new GoogleApiError('Forbidden', 403, 'forbidden');
      }),
    });
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth: createFakeOAuth(),
      youtube,
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    const { state } = await service.authUrl('user-1');
    await service.exchange('user-1', { code: 'c1', state });

    await expect(service.captions('user-1', { videoId: 'yt-third-party' })).rejects.toMatchObject({
      statusCode: 422,
      code: 'captions_forbidden_third_party',
      message:
        'A API oficial do YouTube libera download automático de legendas apenas para vídeos do próprio canal conectado. Para vídeos de terceiros, cole a transcrição ou importe um arquivo SRT/VTT.',
    });
  });

  it('returns 400 youtube_not_connected when account is not connected', async () => {
    const service = createYoutubeOAuthService({
      repository: createFakeRepo(),
      oauth: createFakeOAuth(),
      youtube: createFakeYoutube(),
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    await expect(service.captions('user-1', { videoId: 'yt-123' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'youtube_not_connected',
    });
  });

  it('returns 404 captions_not_found when video has no caption tracks', async () => {
    const repo = createFakeRepo();
    const service = createYoutubeOAuthService({
      repository: repo,
      oauth: createFakeOAuth(),
      youtube: createFakeYoutube({ listCaptions: vi.fn(async () => []) }),
      cipher: createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey),
      config: OAUTH_CONFIG,
    });

    const { state } = await service.authUrl('user-1');
    await service.exchange('user-1', { code: 'c1', state });

    await expect(service.captions('user-1', { videoId: 'yt-no-caps' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'captions_not_found',
    });
  });

  it('POST /v1/integrations/youtube/captions/:videoId calls official youtube.googleapis.com endpoints with Bearer token', async () => {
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
      GOOGLE_OAUTH_CLIENT_ID: OAUTH_CONFIG.clientId,
      GOOGLE_OAUTH_CLIENT_SECRET: OAUTH_CONFIG.clientSecret,
      GOOGLE_OAUTH_REDIRECT_URI: OAUTH_CONFIG.redirectUri,
      GOOGLE_TOKEN_ENCRYPTION_KEY: OAUTH_CONFIG.tokenEncryptionKey,
    });
    await registerAuth(app, config);

    const cipher = createTokenCipher(OAUTH_CONFIG.tokenEncryptionKey);
    const fakePrisma = {
      googleAccount: {
        findUnique: vi.fn(async () => ({
          id: 'acc-1',
          userId: 'user-1',
          googleUserId: 'sub-1',
          email: 'u@mind.dev',
          accessTokenEnc: cipher.encrypt('ya29.official-token'),
          refreshTokenEnc: null,
          scope: YOUTUBE_READONLY_SCOPE,
          tokenExpiresAt: new Date(Date.now() + 3600_000),
        })),
        upsert: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      oAuthState: {
        create: vi.fn(),
        delete: vi.fn(),
        deleteMany: vi.fn(),
      },
      video: {
        findFirst: vi.fn(async () => ({ id: 'db-video-1', youtubeId: 'yt-vid-1' })),
      },
      transcript: {
        upsert: vi.fn(async () => ({})),
      },
    };

    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = input.toString();
      if (url.startsWith('https://youtube.googleapis.com/youtube/v3/captions?')) {
        return new Response(
          JSON.stringify({ items: [{ id: 'cap-official-1', snippet: { language: 'en', trackKind: 'standard' } }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url === 'https://youtube.googleapis.com/youtube/v3/captions/cap-official-1?tfmt=srt') {
        return new Response('1\n00:00:00,500 --> 00:00:02,000\nOfficial caption line.\n', { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    });

    await app.register(youtubeOAuthRoutes, {
      prefix: '/v1/integrations/youtube',
      prisma: fakePrisma as never,
      config,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    await app.ready();

    const token = app.jwt.sign({ sub: 'user-1', email: 'u@mind.dev' });
    const res = await app.inject({
      method: 'POST',
      url: '/v1/integrations/youtube/captions/yt-vid-1',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      videoId: 'yt-vid-1',
      language: 'en',
      source: 'youtube_official_oauth',
      segments: [{ startSeconds: 0.5, endSeconds: 2, text: 'Official caption line.' }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(firstUrl.toString()).toBe('https://youtube.googleapis.com/youtube/v3/captions?part=snippet&videoId=yt-vid-1');
    expect((firstInit.headers as Record<string, string>).authorization).toBe('Bearer ya29.official-token');
    expect(fakePrisma.transcript.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_videoId: { userId: 'user-1', videoId: 'db-video-1' } },
        create: expect.objectContaining({ source: 'official', language: 'en' }),
      }),
    );

    await app.close();
  });
});
