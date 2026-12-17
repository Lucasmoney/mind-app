import { describe, expect, it } from 'vitest';
import {
  allocateQuotas,
  recommend,
  type RecommendationPreferences,
  type RecommendationSignals,
} from '../src/index';
import type { Video } from '../src/index';

function video(id: string, overrides: Partial<Video> = {}): Video {
  return {
    id,
    title: `Vídeo ${id}`,
    channelId: `channel-${id}`,
    channelName: `Canal ${id}`,
    description: 'Descrição tranquila sobre um assunto específico.',
    durationSeconds: 900,
    categoryIds: ['philosophy'],
    kind: 'educational',
    publishedAt: '2026-12-01T00:00:00.000Z',
    isShort: false,
    isKids: false,
    clickbaitScore: 0.1,
    ...overrides,
  };
}

const prefs: RecommendationPreferences = {
  favoriteCategoryIds: ['philosophy'],
  hiddenCategoryIds: [],
  hiddenChannelIds: [],
  trustedChannelIds: [],
  blockedKeywords: [],
  hideShorts: true,
  hideKids: true,
  prioritizeEducational: false,
  reduceEntertainment: false,
  mix: { knowledge: 65, discovery: 25, entertainment: 10 },
};

const signals: RecommendationSignals = { watchedVideoIds: [], likedVideoIds: [], savedVideoIds: [] };

describe('recommendations', () => {
  it('allocates quotas that sum to the limit', () => {
    const quotas = allocateQuotas({ knowledge: 65, discovery: 25, entertainment: 10 }, 8);
    expect(quotas.knowledge + quotas.discovery + quotas.entertainment).toBe(8);
    expect(quotas.knowledge).toBeGreaterThan(quotas.entertainment);
  });

  it('respects hidden categories, channels, keywords, shorts and kids', () => {
    const videos = [
      video('keep', { categoryIds: ['science'] }),
      video('hidden-category', { categoryIds: ['finance'] }),
      video('hidden-channel', { channelId: 'bad-channel' }),
      video('blocked-word', { title: 'Segredo polêmico revelado' }),
      video('short', { isShort: true }),
      video('kids', { isKids: true }),
    ];
    const result = recommend(
      videos,
      {
        ...prefs,
        hiddenCategoryIds: ['finance'],
        hiddenChannelIds: ['bad-channel'],
        blockedKeywords: ['polêmico'],
      },
      signals,
      10,
    );
    expect(result.map((item) => item.video.id)).toEqual(['keep']);
  });

  it('filters by duration when asked', () => {
    const videos = [video('short-form', { durationSeconds: 60 }), video('long', { durationSeconds: 3600 })];
    const result = recommend(videos, { ...prefs, minDurationSeconds: 300 }, signals, 10);
    expect(result.map((item) => item.video.id)).toEqual(['long']);
  });

  it('down-ranks clickbait against an equally relevant video', () => {
    const calm = video('calm', { clickbaitScore: 0.05 });
    const loud = video('loud', { clickbaitScore: 0.95 });
    const result = recommend([loud, calm], prefs, signals, 2);
    expect(result[0]?.video.id).toBe('calm');
  });

  it('returns a bounded, deduplicated list with the requested mix when possible', () => {
    const videos = [
      ...Array.from({ length: 10 }, (_, i) => video(`k${i}`, { categoryIds: ['philosophy'] })),
      ...Array.from({ length: 10 }, (_, i) => video(`d${i}`, { categoryIds: ['science'] })),
      ...Array.from({ length: 10 }, (_, i) =>
        video(`e${i}`, { categoryIds: ['culture'], kind: 'entertainment', channelId: `ent-${i}` }),
      ),
    ];
    const result = recommend(videos, prefs, signals, 8);
    expect(result).toHaveLength(8);
    expect(new Set(result.map((item) => item.video.id)).size).toBe(8);
    expect(result.filter((item) => item.bucket === 'entertainment').length).toBeGreaterThanOrEqual(1);
    expect(result.filter((item) => item.bucket === 'knowledge').length).toBeGreaterThanOrEqual(5);
  });

  it('returns an empty list for a zero limit and never exceeds 20', () => {
    const videos = Array.from({ length: 30 }, (_, i) => video(`v${i}`));
    expect(recommend(videos, prefs, signals, 0)).toEqual([]);
    expect(recommend(videos, prefs, signals, 999)).toHaveLength(20);
  });

  it('is deterministic for the same input', () => {
    const videos = Array.from({ length: 12 }, (_, i) => video(`v${i}`));
    const a = recommend(videos, prefs, signals, 6).map((item) => item.video.id);
    const b = recommend(videos, prefs, signals, 6).map((item) => item.video.id);
    expect(a).toEqual(b);
  });
});
