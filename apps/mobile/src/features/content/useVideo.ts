import { useEffect, useMemo, useRef, useState } from 'react';
import type { Channel, Video } from '@mind/core';
import { VIDEO_BY_ID } from '@/data/demo/catalog';
import { isApiConfigured } from '@/services/apiClient';
import { fetchChannel, fetchVideo } from '@/services/contentApi';
import { resolvePublicVideo } from '@/services/youtubePublic';
import { useContentStore } from '@/state/content';

/**
 * Resolves a video by id from the local cache/demo catalog, fetching official
 * metadata from the API when it is not cached yet.
 */
export function useVideo(id?: string): { video?: Video; loading: boolean; error?: string } {
  const cached = useContentStore((state) => (id ? state.videos[id] : undefined));
  const cacheVideo = useContentStore((state) => state.cacheVideos);
  const demo = id ? VIDEO_BY_ID[id] : undefined;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const fetched = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!id || cached || demo || fetched.current.has(id)) return;
    fetched.current.add(id);
    let alive = true;
    setLoading(true);
    void (async () => {
      if (isApiConfigured) {
        try {
          const video = await fetchVideo(id);
          if (!alive) return;
          cacheVideo([video]);
          setLoading(false);
          return;
        } catch {
          // Fall back to the keyless public YouTube resolver below.
        }
      }
      const publicVideo = await resolvePublicVideo(id);
      if (!alive) return;
      if (publicVideo) {
        cacheVideo([publicVideo]);
      } else {
        setError('Vídeo indisponível.');
      }
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [id, cached, demo, cacheVideo]);

  return { video: cached ?? demo, loading, ...(error ? { error } : {}) };
}

export function useChannel(id?: string): { channel?: Channel; loading: boolean; error?: string } {
  const cached = useContentStore((state) => (id ? state.channels[id] : undefined));
  const cacheChannel = useContentStore((state) => state.cacheChannel);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const fetched = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!id || cached || !isApiConfigured || fetched.current.has(id)) return;
    fetched.current.add(id);
    let alive = true;
    setLoading(true);
    fetchChannel(id)
      .then((channel) => {
        if (!alive) return;
        cacheChannel(channel);
        setLoading(false);
      })
      .catch((caught) => {
        if (!alive) return;
        setError(caught instanceof Error ? caught.message : 'Canal indisponível.');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id, cached, cacheChannel]);

  return { channel: cached, loading, ...(error ? { error } : {}) };
}

/** Non-hook resolver for lists: cache first, demo catalog second. */
export function resolveVideoFromState(videos: Record<string, Video>, id: string): Video | undefined {
  return videos[id] ?? VIDEO_BY_ID[id];
}

/** Hook version for list screens. Returned function is stable per cache change. */
export function useVideoResolver(): (id: string) => Video | undefined {
  const videos = useContentStore((state) => state.videos);
  return useMemo(() => (id: string) => videos[id] ?? VIDEO_BY_ID[id], [videos]);
}
