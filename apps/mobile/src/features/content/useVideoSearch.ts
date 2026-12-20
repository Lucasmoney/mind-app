import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Video } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { getIsApiConfigured } from '@/services/apiClient';
import { searchVideos, type SearchVideosResponse, type SetupRequired } from '@/services/contentApi';
import { searchPublicYoutube } from '@/services/youtubePublic';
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
  source: 'youtube' | 'youtube_public' | 'catalog' | 'demo' | 'offline';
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
 * Video search with three clearly separated layers:
 * 1. MIND API → official YouTube Data API (full search) when the server has a key;
 * 2. keyless fallback → real YouTube videos from curated channels via their public
 *    YouTube feeds, played in the official embed;
 * 3. demo catalog → clearly labelled sample content, never presented as YouTube.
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

      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);

      try {
        let apiResponse: SearchVideosResponse | null = null;
        let apiError: string | undefined;

        const apiConfigured = getIsApiConfigured();
        if (apiConfigured) {
          try {
            apiResponse = await searchVideos({
              ...(q?.trim() ? { q } : {}),
              ...(categoryId ? { categoryId } : {}),
              ...(channelId ? { channelId } : {}),
              ...(pageToken ? { pageToken } : {}),
              order,
              videoDuration: duration,
              limit,
            });
          } catch (caught) {
            apiError = caught instanceof Error ? caught.message : 'Falha ao buscar vídeos.';
          }
        }
        if (requestId !== requestRef.current) return;

        // 1. Official Data API search through the MIND backend.
        if (apiResponse && apiResponse.source === 'youtube' && apiResponse.items.length > 0) {
          const received = apiResponse;
          cacheVideos(received.items);
          setItems((current) => (append ? dedupe([...current, ...received.items]) : received.items));
          setNextPageToken(received.nextPageToken);
          setSetupRequired(received.setupRequired);
          setSource('youtube');
          setUsingDemo(false);
          return;
        }

        // 2. Keyless real YouTube content from curated channels' public feeds.
        if (!append) {
          try {
            const publicItems = await searchPublicYoutube({
              ...(q?.trim() ? { q } : {}),
              ...(categoryId ? { categoryId } : {}),
              ...(channelId ? { channelId } : {}),
              order,
              limit,
            });
            if (requestId !== requestRef.current) return;
            if (publicItems.length > 0) {
              cacheVideos(publicItems);
              setItems(publicItems);
              setNextPageToken(null);
              setSetupRequired(apiResponse?.setupRequired ?? null);
              setSource('youtube_public');
              setUsingDemo(false);
              return;
            }
          } catch {
            // Network/feed failure falls through to the API catalog or demo fallback.
          }
        }
        if (requestId !== requestRef.current) return;

        // 3. API catalog/demo rows (only when the API answered with items).
        if (apiResponse && apiResponse.items.length > 0) {
          const received = apiResponse;
          cacheVideos(received.items);
          setItems((current) => (append ? dedupe([...current, ...received.items]) : received.items));
          setNextPageToken(received.nextPageToken);
          setSetupRequired(received.setupRequired);
          setSource(received.source);
          setUsingDemo(received.source === 'demo');
          if (apiError) setError(apiError);
          return;
        }

        if (apiError) setError(apiError);
        if (!append) {
          setItems(demoItems);
          setUsingDemo(true);
          setSource(apiConfigured ? 'demo' : 'offline');
          setNextPageToken(null);
          setSetupRequired(
            apiResponse?.setupRequired ??
              (apiConfigured
                ? null
                : {
                    integration: 'api',
                    envVar: 'EXPO_PUBLIC_API_URL',
                    hint: 'A busca no YouTube usa vídeos reais dos canais acompanhados via feeds públicos. Para busca completa no YouTube, configure YOUTUBE_API_KEY no servidor MIND.',
                  }),
          );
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
