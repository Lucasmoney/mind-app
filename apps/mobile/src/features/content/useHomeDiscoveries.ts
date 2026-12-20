import { useCallback, useEffect, useMemo, useState } from 'react';
import { recommend } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { isApiConfigured } from '@/services/apiClient';
import {
  isQuotaExceededError,
  youtubeService,
  type MindVideo,
  type YoutubeSetupRequired,
} from '@/services/youtubeService';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';
import { useVideosStore } from '@/state/videos';

export interface HomeDiscoveries {
  items: MindVideo[];
  loading: boolean;
  loadingMore: boolean;
  source: 'youtube' | 'catalog' | 'demo' | 'offline';
  setupRequired: YoutubeSetupRequired | null;
  quotaExceeded: boolean;
  hasMore: boolean;
  loadMore: () => void;
  error?: string;
}

const MAX_BOUNDED_EXPLORE = 20;

/**
 * Bounded discovery request for Home using `GET /v1/videos/explore`.
 * Supports optional category selection and explicit "Carregar mais" (no infinite feed).
 */
export function useHomeDiscoveries(initialLimit = 6, categoryId?: string): HomeDiscoveries {
  const preferences = useProfileStore((state) => state.preferences);
  const sessionStatus = useSessionStore((state) => state.status);
  const rememberVideos = useVideosStore((state) => state.rememberVideos);

  const [limit, setLimit] = useState(initialLimit);
  const [items, setItems] = useState<MindVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [source, setSource] = useState<HomeDiscoveries['source']>('offline');
  const [setupRequired, setSetupRequired] = useState<YoutubeSetupRequired | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [apiHasMore, setApiHasMore] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setLimit(initialLimit);
  }, [initialLimit, categoryId]);

  const demoFallback = useMemo(() => {
    const pool = categoryId
      ? VIDEOS.filter((video) =>
          categoryId === 'documentary'
            ? video.categoryIds.includes('documentary') || video.categoryIds.includes('documentaries')
            : video.categoryIds.includes(categoryId),
        )
      : VIDEOS;

    return recommend(
      pool,
      {
        favoriteCategoryIds: preferences.favoriteCategoryIds,
        hiddenCategoryIds: preferences.hiddenCategoryIds,
        hiddenChannelIds: preferences.hiddenChannelIds,
        trustedChannelIds: preferences.trustedChannelIds,
        blockedKeywords: preferences.blockedKeywords,
        hideShorts: preferences.hideShorts,
        hideKids: preferences.hideKids,
        prioritizeEducational: preferences.prioritizeEducational,
        reduceEntertainment: preferences.reduceEntertainment,
        mix: preferences.mix,
      },
      { watchedVideoIds: [], likedVideoIds: [], savedVideoIds: [] },
      limit,
    ).map((item) => item.video);
  }, [preferences, limit, categoryId]);

  useEffect(() => {
    let alive = true;

    const run = async () => {
      const isInitial = limit === initialLimit;
      if (isInitial) setLoading(true);
      else setLoadingMore(true);

      setError(undefined);
      setQuotaExceeded(false);

      if (!isApiConfigured) {
        if (!alive) return;
        setItems(demoFallback);
        setSource('offline');
        setApiHasMore(false);
        setSetupRequired({
          integration: 'api',
          envVar: 'EXPO_PUBLIC_API_URL',
          hint: 'Configure EXPO_PUBLIC_API_URL para carregar descobertas reais do YouTube via backend MIND.',
        });
        return;
      }

      try {
        const response = await youtubeService.exploreVideos({
          ...(categoryId ? { categoryId } : {}),
          limit,
        });
        if (!alive) return;

        setSetupRequired(response.setupRequired);
        setQuotaExceeded(Boolean(response.quotaExceeded));
        setSource(response.source);
        setApiHasMore(response.hasMore || (response.searchEnabled && limit < MAX_BOUNDED_EXPLORE && response.items.length >= limit));

        if (response.items.length > 0) {
          rememberVideos(response.items);
          setItems(response.items);
        } else if (response.source === 'demo' || !response.searchEnabled) {
          setItems(demoFallback);
        } else {
          setItems([]);
        }
      } catch (caught) {
        if (!alive) return;
        if (isQuotaExceededError(caught)) {
          setQuotaExceeded(true);
          setError('Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária.');
        } else {
          setError(caught instanceof Error ? caught.message : 'Não foi possível carregar descobertas.');
        }
        setItems(demoFallback);
        setSource('demo');
        setApiHasMore(false);
      } finally {
        if (alive) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    void run();

    return () => {
      alive = false;
    };
  }, [sessionStatus, categoryId, limit, initialLimit, demoFallback, rememberVideos]);

  const loadMore = useCallback(() => {
    setLimit((current) => Math.min(MAX_BOUNDED_EXPLORE, current + 6));
  }, []);

  const hasMore = isApiConfigured && (apiHasMore || (source !== 'demo' && source !== 'offline' && limit < MAX_BOUNDED_EXPLORE && items.length >= limit));

  return {
    items,
    loading,
    loadingMore,
    source,
    setupRequired,
    quotaExceeded,
    hasMore,
    loadMore,
    ...(error ? { error } : {}),
  };
}
