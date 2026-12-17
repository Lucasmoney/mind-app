import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Channel, Video } from '@mind/core';
import { mindStorage } from '@/data/local/storage';

/** YouTube metadata cached on device. Kept short-lived and prunable. */
const DEFAULT_MAX_AGE_MS = 30 * 86_400_000;

interface ContentStore {
  videos: Record<string, Video>;
  channels: Record<string, Channel>;
  cachedAt: Record<string, string>;
  recentSearches: string[];
  cacheVideos: (videos: Video[]) => void;
  cacheChannel: (channel: Channel) => void;
  rememberSearch: (query: string) => void;
  clearSearches: () => void;
  prune: (keepIds?: string[], maxAgeMs?: number) => void;
  resetContent: () => void;
}

export const useContentStore = create<ContentStore>()(
  persist(
    (set, get) => ({
      videos: {},
      channels: {},
      cachedAt: {},
      recentSearches: [],

      cacheVideos: (videos) => {
        if (videos.length === 0) return;
        const now = new Date().toISOString();
        const nextVideos = { ...get().videos };
        const nextDates = { ...get().cachedAt };
        for (const video of videos) {
          nextVideos[video.id] = video;
          nextDates[video.id] = now;
        }
        set({ videos: nextVideos, cachedAt: nextDates });
      },

      cacheChannel: (channel) =>
        set({ channels: { ...get().channels, [channel.id]: channel } }),

      rememberSearch: (query) => {
        const value = query.trim();
        if (value.length < 2) return;
        set({
          recentSearches: [value, ...get().recentSearches.filter((item) => item !== value)].slice(0, 8),
        });
      },

      clearSearches: () => set({ recentSearches: [] }),

      prune: (keepIds = [], maxAgeMs = DEFAULT_MAX_AGE_MS) => {
        const cutoff = Date.now() - maxAgeMs;
        const keep = new Set(keepIds);
        const videos = { ...get().videos };
        const cachedAt = { ...get().cachedAt };
        for (const [id, iso] of Object.entries(cachedAt)) {
          if (keep.has(id)) continue;
          if (new Date(iso).getTime() < cutoff) {
            delete videos[id];
            delete cachedAt[id];
          }
        }
        set({ videos, cachedAt });
      },

      resetContent: () => set({ videos: {}, channels: {}, cachedAt: {}, recentSearches: [] }),
    }),
    { name: 'mind.content', storage: mindStorage, version: 1 },
  ),
);
