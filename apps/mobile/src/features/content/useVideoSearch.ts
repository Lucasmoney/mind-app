import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Video } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { isApiConfigured } from '@/services/apiClient';
import { searchVideos, type SetupRequired } from '@/services/contentApi';
import { useContentStore } from '@/state/content';

export interface UseVideoSearchOptions {
  q?: string;
  categoryId?: string;
  channelId?: string;
  order?: 'relevance' | 'date' | 'viewCount';
  duration?: 'any' | 'short' | 'medium' | 'long';
  limit?: number;
  debounceMs?: number;
  enabled?: boolean;
}

export interface UseVideoSearchResult {
  items: Video[];
  loading: boolean;
  loadingMore: boolean;
  error?: string;
  setupRequired: SetupRequired | null;
  source: 'youtube' | 'catalog' | 'demo' | 'offline';
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
  demoItems: Video[];
  usingDemo: boolean;
}

function dedupe(videos: Video[]): Video[] {
  const seen = new Set<string>();
  return videos.filter((video) => {
    if (seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
}

function filterDemo(options: { q?: string; categoryId?: string; channelId?: string }): Video[] {
  const term = options.q?.trim().toLocaleLowerCase();
  return VIDEOS.filter((video) => {
    if (options.categoryId && !video.categoryIds.includes(options.categoryId)) return false;
    if (options.channelId && video.channelId !== options.channelId) return false;
    if (term) {
      const haystack = `${video.title} ${video.channelName} ${video.description}`.toLocaleLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

/**
 * Real YouTube search through the MIND API, with debounce, pagination and an
 * explicit demo fallback. It never pretends demo data is a YouTube result.
 */
export function useVideoSearch(options: UseVideoSearchOptions = {}): UseVideoSearchResult {
  const {
    q,
    categoryId,
    channelId,
    order = 'relevance',
    duration = 'any',
    limit = 12,
    debounceMs = 450,
    enabled = true,
  } = options;

  const cacheVideos = useContentStore((state) => state.cacheVideos);
  const [items, setItems] = useState<Video[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string>();
  const [setupRequired, setSetupRequired] = useState<SetupRequired | null>(null);
  const [source, setSource] = useState<UseVideoSearchResult['source']>('offline');
  const [usingDemo, setUsingDemo] = useState(false);
  const requestRef = useRef(0);

  const demoItems = useMemo(() => filterDemo({ q, categoryId, channelId }), [q, categoryId, channelId]);

  const fetchPage = useCallback(
    async (pageToken?: string, append = false) => {
      const requestId = ++requestRef.current;

      if (!isApiConfigured) {
        setItems(demoItems);
        setUsingDemo(true);
        setSource('offline');
        setNextPageToken(null);
        setSetupRequired({
          integration: 'api',
          envVar: 'EXPO_PUBLIC_API_URL',
          hint: 'Aponte o app para o backend MIND (services/api) para buscar vídeos reais.',
        });
        return;
      }

      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);

      try {
        const response = await searchVideos({
          ...(q?.trim() ? { q } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(channelId ? { channelId } : {}),
          ...(pageToken ? { pageToken } : {}),
          order,
          videoDuration: duration,
          limit,
        });
        if (requestId !== requestRef.current) return;
        cacheVideos(response.items);
        setItems((current) => (append ? dedupe([...current, ...response.items]) : response.items));
        setNextPageToken(response.nextPageToken);
        setSetupRequired(response.setupRequired);
        setSource(response.source);
        setUsingDemo(response.source === 'demo');
      } catch (caught) {
        if (requestId !== requestRef.current) return;
        setError(caught instanceof Error ? caught.message : 'Falha ao buscar vídeos.');
        if (!append) {
          setItems(demoItems);
          setUsingDemo(true);
          setSource('demo');
          setNextPageToken(null);
        }
      } finally {
        if (requestId === requestRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [q, categoryId, channelId, order, duration, limit, demoItems, cacheVideos],
  );

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      void fetchPage();
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [fetchPage, enabled, debounceMs]);

  return {
    items,
    loading,
    loadingMore,
    ...(error ? { error } : {}),
    setupRequired,
    source,
    hasMore: Boolean(nextPageToken),
    loadMore: () => {
      if (nextPageToken) void fetchPage(nextPageToken, true);
    },
    refresh: () => {
      void fetchPage();
    },
    demoItems,
    usingDemo,
  };
}
