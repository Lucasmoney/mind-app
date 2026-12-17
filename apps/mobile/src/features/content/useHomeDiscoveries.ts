import { useEffect, useMemo, useState } from 'react';
import { recommend, type Video } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { categorySearchTerm } from '@/data/content/categoryQueries';
import { isApiConfigured } from '@/services/apiClient';
import { fetchRecommended, searchVideos, type SetupRequired } from '@/services/contentApi';
import { useContentStore } from '@/state/content';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';

export interface HomeDiscoveries {
  items: Video[];
  loading: boolean;
  source: 'youtube' | 'demo' | 'offline';
  setupRequired: SetupRequired | null;
  error?: string;
}

/**
 * One bounded discovery request for the Home screen.
 * Signed in: the server's recommender. Guest: one category search.
 * Without a key/API: the demo catalog, explicitly reported as such.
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
    if (!isApiConfigured) {
      setItems(demoFallback);
      setSource('offline');
      return;
    }
    setLoading(true);
    setError(undefined);
    const request = sessionUser
      ? fetchRecommended(limit).then((items) => ({
          items,
          source: 'youtube' as const,
          setup: null as SetupRequired | null,
        }))
      : searchVideos({
          q: categorySearchTerm(preferences.favoriteCategoryIds[0] ?? 'philosophy'),
          limit,
        }).then((response) => ({
          items: response.items,
          source: response.source,
          setup: response.setupRequired,
        }));

    request
      .then(({ items: videos, source: apiSource, setup }) => {
        if (!alive) return;
        cacheVideos(videos);
        setSetupRequired(setup);
        if (videos.length > 0) {
          setItems(videos);
          setSource(apiSource === 'youtube' ? 'youtube' : 'demo');
        } else {
          setItems(demoFallback);
          setSource('demo');
        }
      })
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
