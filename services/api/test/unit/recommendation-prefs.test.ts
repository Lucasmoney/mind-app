import { describe, expect, it } from 'vitest';
import type { UserPreferences } from '@prisma/client';
import { toRecommendationPreferences } from '../../src/modules/videos/videos.service.js';

function prefs(overrides: Partial<UserPreferences>): UserPreferences {
  return {
    id: 'p1',
    userId: 'u1',
    favoriteCategoryIds: [],
    hiddenCategoryIds: [],
    hiddenChannelIds: [],
    blockedKeywords: [],
    trustedChannelIds: [],
    hideShorts: false,
    hideKids: true,
    prioritizeEducational: true,
    reduceEntertainment: false,
    mix: { knowledge: 65, discovery: 25, entertainment: 10 },
    autoplay: false,
    notificationsEnabled: true,
    reminderHour: null,
    theme: 'dark',
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('toRecommendationPreferences', () => {
  it('uses the product defaults without preferences', () => {
    const mapped = toRecommendationPreferences(null);
    expect(mapped.mix).toEqual({ knowledge: 65, discovery: 25, entertainment: 10 });
    expect(mapped.hideKids).toBe(true);
    expect(mapped.prioritizeEducational).toBe(true);
  });

  it('carries the stored mix and filters', () => {
    const mapped = toRecommendationPreferences(
      prefs({ mix: { knowledge: 50, discovery: 30, entertainment: 20 }, hiddenCategoryIds: ['culture'], hideShorts: true }),
    );
    expect(mapped.mix).toEqual({ knowledge: 50, discovery: 30, entertainment: 20 });
    expect(mapped.hiddenCategoryIds).toEqual(['culture']);
    expect(mapped.hideShorts).toBe(true);
  });

  it('falls back per-field when the stored JSON is malformed', () => {
    const mapped = toRecommendationPreferences(prefs({ mix: { knowledge: 'x' } }));
    expect(mapped.mix).toEqual({ knowledge: 65, discovery: 25, entertainment: 10 });
  });
});
