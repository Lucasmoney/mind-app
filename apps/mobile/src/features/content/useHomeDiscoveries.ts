import { useEffect, useMemo, useState } from 'react';
import { recommend, type Video } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { categorySearchTerm } from '@/data/content/categoryQueries';
import { isApiConfigured } from '@/services/apiClient';
import { fetchRecommended, searchVideos, type SetupRequired } from '@/services/contentApi';
import { searchPublicYoutube } from '@/services/youtubePublic';
import { useContentStore } from '@/state/content';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';

export interface HomeDiscoveries {
  items: Video[];
  loading: boolean;
  source: 'youtube' | 'youtube_public' | 'demo' | 'offline';
  setupRequired: SetupRequired | null;
  error?: string;
}

/**
 * One bounded discovery request for the Home screen.
 * 1. Signed in + server key: the server's recommender with official YouTube data.
 * 2. Otherwise: real YouTube videos from curated channels' public feeds.
 * 3. Last resort: the demo catalog, explicitly reported as such.
 */
export function useHomeDiscoveries(limit = 6): HomeDiscoveries {
  const preferences = useProfileStore((state) => state.preferences);
  const sessionUser = useSessionStore((state) => state.user);
  const cacheVideos = useContentStore((state) => state.cacheVideos);
  const [items, setItems] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<HomeDiscoveries['source']>('offline');
  const [setupRequired, setSetupRequired] = useState<SetupRequired | null>(null);
  const [error, setError] = useState<string>();

  const demoFallback = useMemo(
    () =>
      recommend(
        VIDEOS,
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
      ).map((item) => item.video),
    [preferences, limit],
  );

  useEffect(() => {
    let alive = true;
    let apiError: string | undefined;

    const run = async () => {
      setLoading(true);
      setError(undefined);
      setSetupRequired(null);

      if (isApiConfigured) {
        try {
          if (sessionUser) {
            const videos = await fetchRecommended(limit);
            if (!alive) return;
            const realVideos = videos.filter((video) => !video.isDemo);
            if (realVideos.length > 0) {
              cacheVideos(realVideos);
              setItems(realVideos);
              setSource('youtube');
              return;
            }
          } else {
            const response = await searchVideos({
              q: categorySearchTerm(preferences.favoriteCategoryIds[0] ?? 'philosophy'),
              limit,
            });
            if (!alive) return;
            setSetupRequired(response.setupRequired);
            if (response.source === 'youtube' && response.items.length > 0) {
              cacheVideos(response.items);
              setItems(response.items);
              setSource('youtube');
              return;
            }
          }
        } catch (caught) {
          apiError = caught instanceof Error ? caught.message : 'Falha ao carregar descobertas.';
        }
      }

      // Keyless real YouTube content from curated channels' public feeds.
      try {
        const publicItems = await searchPublicYoutube({
          categoryId: preferences.favoriteCategoryIds[0],
          limit,
        });
        if (!alive) return;
        if (publicItems.length > 0) {
          cacheVideos(publicItems);
          setItems(publicItems);
          setSource('youtube_public');
          if (apiError) setError(apiError);
          return;
        }
      } catch {
        // Falls through to the demo fallback below.
      }

      if (!alive) return;
      if (apiError) setError(apiError);
      setItems(demoFallback);
      setSource('demo');
    };

    run()
      .catch((caught) => {
        if (!alive) return;
        setError(caught instanceof Error ? caught.message : 'Falha ao carregar descobertas.');
        setItems(demoFallback);
        setSource('demo');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [sessionUser, preferences.favoriteCategoryIds, limit, demoFallback, cacheVideos]);

  return { items, loading, source, setupRequired, ...(error ? { error } : {}) };
}
