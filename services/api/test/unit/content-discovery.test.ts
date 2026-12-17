import { describe, expect, it, vi } from 'vitest';
import { createVideoService } from '../../src/modules/videos/videos.service.js';
import { createChannelService } from '../../src/modules/channels/channels.service.js';
import type { YoutubeProvider, YoutubeVideoMetadata, YoutubeChannelMetadata } from '../../src/providers/youtube.js';
import type { VideoRepository } from '../../src/modules/videos/videos.repository.js';
import type { ChannelRepository } from '../../src/modules/channels/channels.repository.js';

const videoMeta: YoutubeVideoMetadata = {
  youtubeId: 'yt-video-1',
  title: 'Nietzsche e o niilismo',
  description: 'Uma aula sobre Nietzsche.',
  channelYoutubeId: 'yt-channel-1',
  channelName: 'Canal Pense',
  thumbnailUrl: 'https://i.ytimg.com/vi/yt-video-1/hqdefault.jpg',
  publishedAt: '2026-01-01T00:00:00.000Z',
  durationSeconds: 1200,
  viewCount: 1000,
  isShort: false,
  embeddable: true,
};

const channelMeta: YoutubeChannelMetadata = {
  youtubeId: 'yt-channel-1',
  name: 'Canal Pense',
  handle: '@canalpense',
  description: 'Filosofia sem pressa.',
  avatarUrl: 'https://yt3.googleusercontent.com/avatar.jpg',
  subscriberCount: 12000,
};

const videoRow = {
  id: 'db-video-1',
  youtubeId: 'yt-video-1',
  title: videoMeta.title,
  channelId: 'db-channel-1',
  channelName: videoMeta.channelName,
  description: videoMeta.description,
  thumbnailUrl: videoMeta.thumbnailUrl ?? null,
  durationSeconds: videoMeta.durationSeconds,
  categoryIds: ['philosophy'],
  kind: 'educational',
  publishedAt: new Date(videoMeta.publishedAt),
  viewCount: videoMeta.viewCount ?? null,
  likeCount: null,
  isShort: false,
  isKids: false,
  clickbaitScore: 0,
  language: 'pt',
  isDemo: false,
} as unknown as Awaited<ReturnType<VideoRepository['upsertFromYoutube']>>;

const channelRow = {
  id: 'db-channel-1',
  youtubeId: 'yt-channel-1',
  name: channelMeta.name,
  handle: channelMeta.handle ?? null,
  description: channelMeta.description ?? null,
  avatarSeed: 'yt-channel-1',
  avatarUrl: channelMeta.avatarUrl ?? null,
  subscriberCount: channelMeta.subscriberCount ?? null,
  videoCount: null,
} as unknown as Awaited<ReturnType<ChannelRepository['upsertFromYoutube']>>;

function fakeYoutube(overrides: Partial<YoutubeProvider> = {}): YoutubeProvider {
  return {
    isConfigured: () => true,
    search: vi.fn(async () => ({
      items: [videoMeta],
      nextPageToken: 'NEXT_PAGE',
      totalResults: 42,
      cached: false,
    })),
    getVideos: vi.fn(async () => [videoMeta]),
    getChannels: vi.fn(async () => [channelMeta]),
    searchChannels: vi.fn(async () => [channelMeta]),
    ...overrides,
  };
}

function fakeVideoRepository(overrides: Partial<VideoRepository> = {}): VideoRepository {
  return {
    findById: vi.fn(async () => null),
    findMany: vi.fn(async () => []),
    count: vi.fn(async () => 0),
    listForRecommendation: vi.fn(async () => []),
    findPreferences: vi.fn(async () => null),
    findSignals: vi.fn(async () => ({ watchedVideoIds: [], savedVideoIds: [], likedVideoIds: [] })),
    upsertFromYoutube: vi.fn(async () => videoRow),
    ...overrides,
  } as VideoRepository;
}

function fakeChannelRepository(overrides: Partial<ChannelRepository> = {}): ChannelRepository {
  return {
    findById: vi.fn(async () => null),
    searchByName: vi.fn(async () => []),
    upsertFromYoutube: vi.fn(async () => channelRow),
    ...overrides,
  } as ChannelRepository;
}

describe('real content discovery', () => {
  it('returns official YouTube results with the real page token and total', async () => {
    const youtube = fakeYoutube();
    const service = createVideoService({ repository: fakeVideoRepository(), youtube });
    const result = await service.list({
      q: 'nietzsche',
      order: 'relevance',
      videoDuration: 'any',
      limit: 12,
      offset: 0,
    });
    expect(result.source).toBe('youtube');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.thumbnailUrl).toContain('ytimg');
    expect(result.nextPageToken).toBe('NEXT_PAGE');
    expect(result.total).toBe(42);
    expect(youtube.search).toHaveBeenCalledWith(expect.objectContaining({ q: 'nietzsche', maxResults: 12 }));
  });

  it('passes pageToken through for controlled pagination', async () => {
    const youtube = fakeYoutube();
    const service = createVideoService({ repository: fakeVideoRepository(), youtube });
    const result = await service.list({
      q: 'nietzsche',
      order: 'date',
      videoDuration: 'long',
      pageToken: 'TOKEN_2',
      limit: 12,
      offset: 0,
    });
    expect(result.pageToken).toBe('TOKEN_2');
    expect(youtube.search).toHaveBeenCalledWith(expect.objectContaining({ pageToken: 'TOKEN_2', order: 'date', videoDuration: 'long' }));
  });

  it('maps quota exhaustion to a clear 429 without breaking the app', async () => {
    const { YoutubeApiError } = await import('../../src/providers/youtube.js');
    const youtube = fakeYoutube({
      search: vi.fn(async () => {
        throw new YoutubeApiError('quota', 403, 'quota_exceeded');
      }),
    });
    const service = createVideoService({ repository: fakeVideoRepository(), youtube });
    await expect(
      service.list({ q: 'x', order: 'relevance', videoDuration: 'any', limit: 12, offset: 0 }),
    ).rejects.toMatchObject({ statusCode: 429 });
  });

  it('reads a channel from YouTube when it is not in the database yet', async () => {
    const youtube = fakeYoutube();
    const service = createChannelService({ repository: fakeChannelRepository(), youtube });
    const channel = await service.getById('yt-channel-1');
    expect(channel.name).toBe('Canal Pense');
    expect(channel.avatarUrl).toContain('googleusercontent');
    expect(youtube.getChannels).toHaveBeenCalledWith(['yt-channel-1']);
  });

  it('searches channels through the official API and caches them', async () => {
    const repository = fakeChannelRepository();
    const service = createChannelService({ repository, youtube: fakeYoutube() });
    const result = await service.search('filosofia', 5);
    expect(result.source).toBe('youtube');
    expect(result.items[0]?.name).toBe('Canal Pense');
    expect(repository.upsertFromYoutube).toHaveBeenCalled();
  });
});
