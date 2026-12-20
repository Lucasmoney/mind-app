import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Channel, Video } from '@mind/core';
import { VIDEO_BY_ID } from '@/data/demo/catalog';
import { mindStorage } from '@/data/local/storage';
import { useContentStore } from '@/state/content';
import type { MindVideo } from '@/services/youtubeService';

const MAX_RECENT_VIDEOS = 120;
const MAX_RECENT_CHANNELS = 60;

interface VideosStore {
  videos: Record<string, MindVideo>;
  channels: Record<string, Channel>;
  recentIds: string[];
  rememberVideos: (videos: MindVideo[]) => void;
  rememberChannel: (channel: Channel) => void;
  getVideoById: (id: string) => MindVideo | undefined;
  getChannelById: (id: string) => Channel | undefined;
  clearRecentVideos: () => void;
}

export const useVideosStore = create<VideosStore>()(
  persist(
    (set, get) => ({
      videos: {},
      channels: {},
      recentIds: [],

      rememberVideos: (incoming) => {
        if (incoming.length === 0) return;

        const nextVideos: Record<string, MindVideo> = { ...get().videos };
        const incomingIds: string[] = [];

        for (const video of incoming) {
          if (!video?.id) continue;
          nextVideos[video.id] = video;
          incomingIds.push(video.id);
        }

        const nextRecentIds = [
          ...incomingIds,
          ...get().recentIds.filter((id) => !incomingIds.includes(id)),
        ].slice(0, MAX_RECENT_VIDEOS);

        const keepSet = new Set(nextRecentIds);
        for (const id of Object.keys(nextVideos)) {
          if (!keepSet.has(id)) delete nextVideos[id];
        }

        set({ videos: nextVideos, recentIds: nextRecentIds });
        useContentStore.getState().cacheVideos(incoming as Video[]);
      },

      rememberChannel: (channel) => {
        if (!channel?.id) return;
        const current = get().channels;
        const keys = Object.keys(current);
        const nextChannels: Record<string, Channel> = { ...current, [channel.id]: channel };
        if (keys.length >= MAX_RECENT_CHANNELS) {
          for (const key of keys.slice(0, keys.length - MAX_RECENT_CHANNELS + 1)) {
            if (key !== channel.id) delete nextChannels[key];
          }
        }
        set({ channels: nextChannels });
        useContentStore.getState().cacheChannel(channel);
      },

      getVideoById: (id) => {
        if (!id) return undefined;
        return get().videos[id] ?? useContentStore.getState().videos[id] ?? VIDEO_BY_ID[id];
      },

      getChannelById: (id) => {
        if (!id) return undefined;
        return get().channels[id] ?? useContentStore.getState().channels[id];
      },

      clearRecentVideos: () => set({ videos: {}, channels: {}, recentIds: [] }),
    }),
    {
      name: 'mind.videos',
      storage: mindStorage,
      version: 1,
      partialize: (state) => ({
        videos: state.videos,
        channels: state.channels,
        recentIds: state.recentIds,
      }),
    },
  ),
);
