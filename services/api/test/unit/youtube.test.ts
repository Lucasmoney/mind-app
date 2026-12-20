import { describe, expect, it, vi } from 'vitest';
import Fastify from 'fastify';
import { loadConfig } from '../../src/config.js';
import { registerAuth } from '../../src/plugins/auth.js';
import { videoRoutes } from '../../src/modules/videos/videos.routes.js';
import {
  SEARCH_CACHE_TTL_MS,
  YoutubeApiError,
  clickbaitScore,
  createYoutubeProvider,
  parseIsoDuration,
  resolveCategorySearchTerm,
  type YoutubeChannelMetadata,
  type YoutubeProvider,
  type YoutubeVideoMetadata,
} from '../../src/providers/youtube.js';
import { createVideoService } from '../../src/modules/videos/videos.service.js';
import type { VideoRepository } from '../../src/modules/videos/videos.repository.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('youtube provider (Data API v3)', () => {
  it('parses ISO-8601 durations and computes bounded clickbait scores', () => {
    expect(parseIsoDuration('PT1H2M3S')).toBe(3723);
    expect(parseIsoDuration('PT15M')).toBe(900);
    expect(parseIsoDuration('invalid')).toBe(0);

    expect(clickbaitScore('Introdução à filosofia antiga')).toBe(0);
    expect(clickbaitScore('CHOCANTE!!! VOCÊ NÃO VAI ACREDITAR!!!')).toBeGreaterThan(0.5);
    expect(clickbaitScore('CHOCANTE!!! VOCÊ NÃO VAI ACREDITAR!!!')).toBeLessThanOrEqual(1);

    expect(resolveCategorySearchTerm('philosophy')).toContain('filosofia');
    expect(resolveCategorySearchTerm('philosophy', 'aristóteles')).toBe('aristóteles');
  });

  it('forwards search filters and caches results within TTL', async () => {
    let clock = 1_000_000;
    const fetchMock = vi.fn(async (input: Parameters<typeof fetch>[0]) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/search')) {
        return jsonResponse({
          nextPageToken: 'PAGE_2',
          pageInfo: { totalResults: 25 },
          items: [{ id: { videoId: 'vid-1' } }],
        });
      }
      if (url.pathname.endsWith('/videos')) {
        return jsonResponse({
          items: [
            {
              id: 'vid-1',
              snippet: {
                title: 'Epistemologia básica',
                description: 'Aula completa.',
                channelId: 'UC-abc',
                channelTitle: 'Canal Saber',
                publishedAt: '2026-10-01T12:00:00Z',
                categoryId: '27',
                thumbnails: { high: { url: 'https://i.ytimg.com/vi/vid-1/hqdefault.jpg' } },
              },
              contentDetails: { duration: 'PT20M5S' },
              statistics: { viewCount: '1200', likeCount: '90' },
              status: { embeddable: true },
            },
          ],
        });
      }
      return jsonResponse({}, 404);
    });

    const provider = createYoutubeProvider({
      apiKey: 'yt-key-test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      now: () => clock,
    });

    expect(provider.isConfigured()).toBe(true);

    const first = await provider.search({
      q: 'epistemologia',
      order: 'date',
      videoDuration: 'medium',
      publishedAfter: '2026-01-01T00:00:00Z',
      pageToken: 'TOK_1',
      maxResults: 8,
    });

    expect(first.cached).toBe(false);
    expect(first.nextPageToken).toBe('PAGE_2');
    expect(first.items[0]?.durationSeconds).toBe(1205);
    expect(first.items[0]?.thumbnailUrl).toBe('https://i.ytimg.com/vi/vid-1/hqdefault.jpg');

    const [searchUrl] = fetchMock.mock.calls[0] as [URL];
    expect(searchUrl.searchParams.get('order')).toBe('date');
    expect(searchUrl.searchParams.get('videoDuration')).toBe('medium');
    expect(searchUrl.searchParams.get('publishedAfter')).toBe('2026-01-01T00:00:00Z');
    expect(searchUrl.searchParams.get('pageToken')).toBe('TOK_1');
    expect(searchUrl.searchParams.get('videoEmbeddable')).toBe('true');

    // Second identical search hits LRU+TTL cache: zero extra fetch calls.
    const second = await provider.search({
      q: 'epistemologia',
      order: 'date',
      videoDuration: 'medium',
      publishedAfter: '2026-01-01T00:00:00Z',
      pageToken: 'TOK_1',
      maxResults: 8,
    });
    expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // After TTL expires, search refreshes from network.
    clock += SEARCH_CACHE_TTL_MS + 1;
    const third = await provider.search({
      q: 'epistemologia',
      order: 'date',
      videoDuration: 'medium',
      publishedAfter: '2026-01-01T00:00:00Z',
      pageToken: 'TOK_1',
      maxResults: 8,
    });
    expect(third.cached).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3); // search refreshed; video metadata still in 6h cache
  });

  it('throws YoutubeApiError with isQuotaExceeded=true when quota is exhausted', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ error: { message: 'Quota exceeded', errors: [{ reason: 'quotaExceeded' }] } }, 403),
    );
    const provider = createYoutubeProvider({
      apiKey: 'yt-key-test',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await expect(provider.search({ q: 'filosofia' })).rejects.toMatchObject({
      name: 'YoutubeApiError',
      statusCode: 403,
      reason: 'quota_exceeded',
      isQuotaExceeded: true,
    });
  });
});

const sampleMeta: YoutubeVideoMetadata = {
  youtubeId: 'yt-vid-1',
  title: 'Método Científico',
  description: 'Como testar hipóteses.',
  channelYoutubeId: 'UC-science',
  channelName: 'Ciência Clara',
  thumbnailUrl: 'https://i.ytimg.com/vi/yt-vid-1/hqdefault.jpg',
  publishedAt: '2026-11-01T00:00:00.000Z',
  durationSeconds: 900,
  viewCount: 5000,
  likeCount: 300,
  youtubeCategoryId: '28',
  isShort: false,
  embeddable: true,
};

const sampleChannelMeta: YoutubeChannelMetadata = {
  youtubeId: 'UC-science',
  name: 'Ciência Clara',
  handle: '@cienciaclara',
  description: 'Divulgação científica.',
  avatarUrl: 'https://yt3.googleusercontent.com/science.jpg',
  subscriberCount: 45000,
  videoCount: 120,
};

function makeVideoRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'db-vid-1',
    youtubeId: 'yt-vid-1',
    title: sampleMeta.title,
    channelId: 'db-chan-1',
    channelName: sampleMeta.channelName,
    description: sampleMeta.description,
    thumbnailUrl: sampleMeta.thumbnailUrl ?? null,
    durationSeconds: sampleMeta.durationSeconds,
    categoryIds: ['science'],
    kind: 'educational',
    publishedAt: new Date(sampleMeta.publishedAt),
    viewCount: 5000,
    likeCount: 300,
    isShort: false,
    isKids: false,
    clickbaitScore: 0,
    language: 'pt',
    isDemo: false,
    createdAt: new Date(),
    ...overrides,
  };
}

function makeChannelRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'db-chan-1',
    youtubeId: 'UC-science',
    name: sampleChannelMeta.name,
    handle: sampleChannelMeta.handle ?? null,
    description: sampleChannelMeta.description ?? null,
    avatarSeed: 'UC-science',
    avatarUrl: sampleChannelMeta.avatarUrl ?? null,
    subscriberCount: 45000,
    videoCount: 120,
    createdAt: new Date(),
    ...overrides,
  };
}

function fakeRepo(overrides: Partial<VideoRepository> = {}): VideoRepository {
  return {
    findById: vi.fn(async () => null),
    findChannelById: vi.fn(async () => null),
    findMany: vi.fn(async () => []),
    count: vi.fn(async () => 0),
    listForRecommendation: vi.fn(async () => []),
    findPreferences: vi.fn(async () => null),
    findSignals: vi.fn(async () => ({ watchedVideoIds: [], savedVideoIds: [], likedVideoIds: [] })),
    upsertChannelFromYoutube: vi.fn(async () => makeChannelRow()),
    upsertFromYoutube: vi.fn(async () => makeVideoRow()),
    ...overrides,
  } as unknown as VideoRepository;
}

function fakeYoutubeProvider(overrides: Partial<YoutubeProvider> = {}): YoutubeProvider {
  return {
    isConfigured: () => true,
    search: vi.fn(async () => ({
      items: [sampleMeta],
      nextPageToken: 'NEXT_TOK',
      totalResults: 10,
      cached: false,
    })),
    getVideos: vi.fn(async () => [sampleMeta]),
    getChannels: vi.fn(async () => [sampleChannelMeta]),
    searchChannels: vi.fn(async () => [sampleChannelMeta]),
    ...overrides,
  };
}

describe('videos service (discovery, channels, explore)', () => {
  it('supports duration and categoryId filters and returns thumbnailUrl, nextPageToken, quotaExceeded, source', async () => {
    const youtube = fakeYoutubeProvider();
    const service = createVideoService({ repository: fakeRepo(), youtube });

    const result = await service.list({
      categoryId: 'science',
      order: 'viewCount',
      duration: 'medium',
      publishedAfter: '2026-01-01T00:00:00Z',
      limit: 12,
      offset: 0,
    });

    expect(result.source).toBe('youtube');
    expect(result.quotaExceeded).toBe(false);
    expect(result.nextPageToken).toBe('NEXT_TOK');
    expect(result.setupRequired).toBeNull();
    expect(result.items[0]?.thumbnailUrl).toContain('ytimg.com');
    expect(youtube.search).toHaveBeenCalledWith(
      expect.objectContaining({
        q: expect.stringContaining('ciencia'),
        order: 'viewCount',
        videoDuration: 'medium',
        publishedAfter: '2026-01-01T00:00:00Z',
      }),
    );
  });

  it('channelVideos combines channels.list and search.list with channelId, q, and pageToken', async () => {
    const youtube = fakeYoutubeProvider();
    const service = createVideoService({ repository: fakeRepo(), youtube });

    const result = await service.channelVideos('UC-science', {
      q: 'hipótese',
      order: 'date',
      pageToken: 'PAGE_2',
      limit: 10,
      offset: 0,
    });

    expect(youtube.getChannels).toHaveBeenCalledWith(['UC-science']);
    expect(youtube.search).toHaveBeenCalledWith(
      expect.objectContaining({
        channelId: 'UC-science',
        q: 'hipótese',
        pageToken: 'PAGE_2',
        order: 'date',
      }),
    );
    expect(result.channel.name).toBe('Ciência Clara');
    expect(result.channel.avatarUrl).toContain('googleusercontent.com');
    expect(result.items).toHaveLength(1);
    expect(result.nextPageToken).toBe('NEXT_TOK');
    expect(result.quotaExceeded).toBe(false);
  });

  it('explore returns bounded curated discovery and degrades gracefully on quota exceeded', async () => {
    const demoRow = makeVideoRow({ id: 'demo-1', youtubeId: null, isDemo: true, categoryIds: ['philosophy'] });
    const youtube = fakeYoutubeProvider({
      search: vi.fn(async () => {
        throw new YoutubeApiError('quota', 403, 'quota_exceeded');
      }),
    });
    const repo = fakeRepo({
      listForRecommendation: vi.fn(async () => [demoRow as never]) as unknown as VideoRepository['listForRecommendation'],
    });
    const service = createVideoService({ repository: repo, youtube });

    const result = await service.explore(undefined, { categoryId: 'philosophy', limit: 8 });
    expect(result.hasMore).toBe(false);
    expect(result.nextPageToken).toBeNull();
    expect(result.quotaExceeded).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.categories.length).toBeGreaterThan(0);
  });

  it('allows public unauthenticated access on /v1/videos, /explore, /channels/:channelId, /:id', async () => {
    const app = Fastify();
    const config = loadConfig({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      JWT_ACCESS_SECRET: 'x'.repeat(48),
      NODE_ENV: 'test',
    });
    await registerAuth(app, config);

    const demoChannel = makeChannelRow({ id: 'demo-chan', youtubeId: null, name: 'Demo Channel' });
    const demoVideo = makeVideoRow({ id: 'demo-vid', youtubeId: null, isDemo: true, channelId: 'demo-chan' });
    const fakePrisma = {
      video: {
        findMany: vi.fn(async () => [demoVideo]),
        count: vi.fn(async () => 1),
        findFirst: vi.fn(async () => demoVideo),
      },
      channel: {
        findFirst: vi.fn(async () => demoChannel),
      },
      userPreferences: { findUnique: vi.fn(async () => null) },
      watchProgress: { findMany: vi.fn(async () => []) },
      savedVideo: { findMany: vi.fn(async () => []) },
    };

    await app.register(videoRoutes, { prefix: '/v1/videos', prisma: fakePrisma as never, config });
    await app.ready();

    for (const url of [
      '/v1/videos',
      '/v1/videos/explore',
      '/v1/videos/channels/demo-chan',
      '/v1/videos/demo-vid',
    ]) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode, url).toBe(200);
    }

    const recommended = await app.inject({ method: 'GET', url: '/v1/videos/recommended' });
    expect(recommended.statusCode).toBe(401);

    await app.close();
  });
});
