import { describe, expect, it } from 'vitest';
import {
  buildFeedXmlForTest,
  findPublicChannel,
  inferCategoriesFromQuery,
  matchesQuery,
  parseFeedXml,
  PUBLIC_YOUTUBE_CHANNELS,
  publicChannelsMatching,
  selectChannelsForQuery,
} from '@/services/youtubePublic';

const CHANNEL = PUBLIC_YOUTUBE_CHANNELS[0]!;

describe('public YouTube feed parser', () => {
  it('parses real YouTube entries with ids, thumbnails and views', () => {
    const xml = buildFeedXmlForTest(
      [
        {
          id: 'abc123XYZ_-',
          title: 'Filosofia & ciência: Nietzsche',
          published: '2026-12-01T10:00:00+00:00',
          description: 'Vídeo real de teste.',
          views: 4321,
        },
      ],
      'Ciência Todo Dia',
    );
    const videos = parseFeedXml(xml, CHANNEL);
    expect(videos).toHaveLength(1);
    const video = videos[0]!;
    expect(video.id).toBe('yt-abc123XYZ_-');
    expect(video.youtubeId).toBe('abc123XYZ_-');
    expect(video.title).toBe('Filosofia & ciência: Nietzsche');
    expect(video.channelId).toBe(CHANNEL.id);
    expect(video.isDemo).toBe(false);
    expect(video.viewCount).toBe(4321);
    expect(video.thumbnailUrl).toContain('abc123XYZ_-');
    expect(video.categoryIds).toContain('science');
  });

  it('matches queries ignoring accents and requires every token', () => {
    const [video] = parseFeedXml(
      buildFeedXmlForTest(
        [{ id: 'vid000001', title: 'Aula de Filosofia sobre Nietzsche', published: '2026-12-01T10:00:00+00:00' }],
        'Canal',
      ),
      CHANNEL,
    );
    expect(video).toBeDefined();
    expect(matchesQuery(video!, 'nietzsche')).toBe(true);
    expect(matchesQuery(video!, 'filosofia nietzsche')).toBe(true);
    expect(matchesQuery(video!, 'quimica')).toBe(false);
  });

  it('suggests categories and channels from a query', () => {
    expect(inferCategoriesFromQuery('filosofia')).toContain('philosophy');
    expect(inferCategoriesFromQuery('historia')).toContain('history');
    const selected = selectChannelsForQuery({ q: 'filosofia' });
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.some((channel) => channel.categoryIds.includes('philosophy'))).toBe(true);
    expect(selected.length).toBeLessThanOrEqual(10);
  });

  it('resolves curated public channels and search by name', () => {
    expect(findPublicChannel(CHANNEL.id)?.name).toBe(CHANNEL.name);
    expect(findPublicChannel('ch-pense')).toBeUndefined();
    expect(publicChannelsMatching('ciencia').some((channel) => channel.id === CHANNEL.id)).toBe(true);
    expect(findPublicChannel(CHANNEL.id)?.id.startsWith('UC')).toBe(true);
  });

  it('normalizes singular documentary categoryId to curated documentaries channels', () => {
    const selected = selectChannelsForQuery({ categoryId: 'documentary' });
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.every((channel) => channel.categoryIds.includes('documentaries'))).toBe(true);
  });
});
