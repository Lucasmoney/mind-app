import { useEffect, useMemo, useRef, useState } from 'react';
import type { Channel } from '@mind/core';
import { VIDEO_BY_ID } from '@/data/demo/catalog';
import { getIsApiConfigured } from '@/services/apiClient';
import { fetchChannel } from '@/services/contentApi';
import { youtubeService, type MindVideo } from '@/services/youtubeService';
import { findPublicChannel, resolvePublicVideo } from '@/services/youtubePublic';
import { useContentStore } from '@/state/content';
import { useVideosStore } from '@/state/videos';

/**
 * Resolves a video by id from `useVideosStore` / `GET /v1/videos/:id`,
 * falling back to `VIDEO_BY_ID` only for demo IDs.
 */
export function useVideo(id?: string): { video?: MindVideo; loading: boolean; error?: string } {
  const storedVideo = useVideosStore((state) => (id ? state.videos[id] : undefined));
  const legacyCached = useContentStore((state) => (id ? state.videos[id] : undefined));
  const rememberVideos = useVideosStore((state) => state.rememberVideos);
  const demo = id ? VIDEO_BY_ID[id] : undefined;
  const cached = storedVideo ?? legacyCached;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const fetched = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!id || cached || demo || fetched.current.has(id)) return;
    fetched.current.add(id);
    let alive = true;
    setLoading(true);
    setError(undefined);

    void (async () => {
      const isBareYoutubeId = /^[A-Za-z0-9_-]{11}$/.test(id);
      const isYoutubeId = id.startsWith('yt-') || isBareYoutubeId;

      if (getIsApiConfigured()) {
        try {
          const video = await youtubeService.fetchVideoById(id);
          if (!alive) return;
          rememberVideos([video]);
          setLoading(false);
          return;
        } catch (caught) {
          if (!alive) return;
          if (!isYoutubeId) {
            setError(caught instanceof Error ? caught.message : 'Vídeo indisponível.');
            setLoading(false);
            return;
          }
        }
      }

      if (isYoutubeId) {
        const publicVideo = isBareYoutubeId ? await resolvePublicVideo(`yt-${id}`) : await resolvePublicVideo(id);
        if (!alive) return;
        if (publicVideo) {
          rememberVideos([publicVideo]);
          setLoading(false);
          return;
        }
      }

      if (alive) {
        setError('Vídeo indisponível.');
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [id, cached, demo, rememberVideos]);

  return { video: cached ?? demo, loading, ...(error ? { error } : {}) };
}

export function useChannel(id?: string): { channel?: Channel; loading: boolean; error?: string } {
  const storedChannel = useVideosStore((state) => (id ? state.channels[id] : undefined));
  const legacyCached = useContentStore((state) => (id ? state.channels[id] : undefined));
  const rememberChannel = useVideosStore((state) => state.rememberChannel);
  const publicChannel = id ? findPublicChannel(id) : undefined;
  const cached = storedChannel ?? legacyCached ?? publicChannel;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const fetched = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!id || storedChannel || legacyCached || fetched.current.has(id)) return;
    if (!getIsApiConfigured()) {
      if (publicChannel) rememberChannel(publicChannel);
      return;
    }
    fetched.current.add(id);
    let alive = true;
    setLoading(true);
    fetchChannel(id)
      .then((channel) => {
        if (!alive) return;
        rememberChannel(channel);
        setLoading(false);
      })
      .catch((caught) => {
        if (!alive) return;
        if (publicChannel) {
          rememberChannel(publicChannel);
        } else {
          setError(caught instanceof Error ? caught.message : 'Canal indisponível.');
        }
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id, storedChannel, legacyCached, publicChannel, rememberChannel]);

  return { channel: cached, loading, ...(error ? { error } : {}) };
}

/** Non-hook resolver for lists: remembered real videos first, demo catalog second. */
export function resolveVideoFromState(videos: Record<string, MindVideo>, id: string): MindVideo | undefined {
  return videos[id] ?? useVideosStore.getState().videos[id] ?? VIDEO_BY_ID[id];
}

/** Hook version for list screens. Returned function is stable per cache change. */
export function useVideoResolver(): (id: string) => MindVideo | undefined {
  const recentVideos = useVideosStore((state) => state.videos);
  const legacyVideos = useContentStore((state) => state.videos);
  return useMemo(
    () => (id: string) => recentVideos[id] ?? legacyVideos[id] ?? VIDEO_BY_ID[id],
    [recentVideos, legacyVideos],
  );
}
