import { useCallback, useEffect, useMemo, useState } from 'react';
import { recommend } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { getIsApiConfigured } from '@/services/apiClient';
import { searchPublicYoutube } from '@/services/youtubePublic';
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
  source: 'youtube' | 'youtube_public' | 'catalog' | 'demo' | 'offline';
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

      const loadPublicFallback = async (): Promise<boolean> => {
        try {
          const publicItems = await searchPublicYoutube({
            ...(categoryId ? { categoryId } : {}),
            limit,
          });
          if (!alive) return true;
          if (publicItems.length > 0) {
            rememberVideos(publicItems);
            setItems(publicItems);
            setSource('youtube_public');
            setSetupRequired(null);
            setApiHasMore(limit < MAX_BOUNDED_EXPLORE && publicItems.length >= limit);
            return true;
          }
        } catch {
          // Network/RSS failure falls through to demo fallback.
        }
        return false;
      };

      try {
        if (!getIsApiConfigured()) {
          if (await loadPublicFallback()) return;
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

        const response = await youtubeService.exploreVideos({
          ...(categoryId ? { categoryId } : {}),
          limit,
        });
        if (!alive) return;

        setQuotaExceeded(Boolean(response.quotaExceeded));

        if (response.items.length > 0 && response.source !== 'demo' && response.searchEnabled) {
          rememberVideos(response.items);
          setItems(response.items);
          setSource(response.source);
          setSetupRequired(response.setupRequired);
          setApiHasMore(
            response.hasMore ||
              (response.searchEnabled && limit < MAX_BOUNDED_EXPLORE && response.items.length >= limit),
          );
          return;
        }

        if (await loadPublicFallback()) return;
        if (!alive) return;

        setSetupRequired(response.setupRequired);
        setSource(response.source);
        setApiHasMore(false);
        if (response.items.length > 0) {
          rememberVideos(response.items);
          setItems(response.items);
        } else {
          setItems(demoFallback);
        }
      } catch (caught) {
        if (!alive) return;
        const quota = isQuotaExceededError(caught);
        if (quota) {
          setQuotaExceeded(true);
        }

        if (await loadPublicFallback()) {
          if (quota) {
            setError('Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária.');
          }
          return;
        }
        if (!alive) return;

        if (quota) {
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

  const hasMore =
    (getIsApiConfigured() && apiHasMore) ||
    ((source === 'youtube' || source === 'youtube_public' || source === 'catalog') &&
      limit < MAX_BOUNDED_EXPLORE &&
      items.length >= limit);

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
