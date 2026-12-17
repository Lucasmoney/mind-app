import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Playlist } from '@mind/core';
import { mindStorage } from '@/data/local/storage';
import { SYSTEM_PLAYLISTS } from '@/data/demo/music';
import { uid } from '@/lib/format';

type RepeatMode = 'off' | 'one' | 'all';

export interface MusicReference {
  id: string;
  title: string;
  artist?: string;
  url: string;
  addedAt: string;
}

interface MusicStore {
  favorites: string[];
  playlists: Playlist[];
  references: MusicReference[];
  recent: string[];
  queue: string[];
  currentIndex: number;
  repeat: RepeatMode;
  shuffle: boolean;
  setQueue: (trackIds: string[], startIndex?: number) => void;
  playTrack: (trackId: string) => void;
  next: () => string | undefined;
  previous: () => string | undefined;
  toggleFavorite: (trackId: string) => void;
  createPlaylist: (name: string) => Playlist;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  addReference: (input: { title: string; artist?: string; url: string }) => boolean;
  removeReference: (id: string) => void;
  setRepeat: (mode: RepeatMode) => void;
  toggleShuffle: () => void;
  resetMusic: () => void;
}

const initial = {
  favorites: [] as string[],
  playlists: SYSTEM_PLAYLISTS,
  references: [] as MusicReference[],
  recent: [] as string[],
  queue: [] as string[],
  currentIndex: 0,
  repeat: 'off' as RepeatMode,
  shuffle: false,
};

export const useMusicStore = create<MusicStore>()(
  persist(
    (set, get) => ({
      ...initial,

      setQueue: (trackIds, startIndex = 0) =>
        set({ queue: trackIds, currentIndex: Math.max(0, Math.min(startIndex, trackIds.length - 1)) }),

      playTrack: (trackId) => {
        const index = get().queue.indexOf(trackId);
        if (index >= 0) {
          set({ currentIndex: index, recent: [trackId, ...get().recent.filter((id) => id !== trackId)].slice(0, 20) });
        } else {
          set({
            queue: [trackId, ...get().queue],
            currentIndex: 0,
            recent: [trackId, ...get().recent.filter((id) => id !== trackId)].slice(0, 20),
          });
        }
      },

      next: () => {
        const { queue, currentIndex, repeat, shuffle } = get();
        if (queue.length === 0) return undefined;
        if (repeat === 'one') return queue[currentIndex];
        if (shuffle && queue.length > 1) {
          let index = currentIndex;
          while (index === currentIndex) index = Math.floor(Math.random() * queue.length);
          set({ currentIndex: index });
          return queue[index];
        }
        const nextIndex = currentIndex + 1;
        if (nextIndex >= queue.length) {
          if (repeat === 'all') {
            set({ currentIndex: 0 });
            return queue[0];
          }
          return undefined;
        }
        set({ currentIndex: nextIndex });
        return queue[nextIndex];
      },

      previous: () => {
        const { queue, currentIndex, repeat } = get();
        if (queue.length === 0) return undefined;
        const previousIndex = currentIndex - 1;
        if (previousIndex < 0) {
          if (repeat === 'all') {
            set({ currentIndex: queue.length - 1 });
            return queue[queue.length - 1];
          }
          return queue[0];
        }
        set({ currentIndex: previousIndex });
        return queue[previousIndex];
      },

      toggleFavorite: (trackId) =>
        set({
          favorites: get().favorites.includes(trackId)
            ? get().favorites.filter((id) => id !== trackId)
            : [trackId, ...get().favorites],
        }),

      createPlaylist: (name) => {
        const playlist: Playlist = {
          id: uid('playlist'),
          name: name.trim() || 'Nova playlist',
          trackIds: [],
          createdAt: new Date().toISOString(),
        };
        set({ playlists: [playlist, ...get().playlists] });
        return playlist;
      },

      addTrackToPlaylist: (playlistId, trackId) =>
        set({
          playlists: get().playlists.map((playlist) =>
            playlist.id === playlistId && !playlist.trackIds.includes(trackId)
              ? { ...playlist, trackIds: [...playlist.trackIds, trackId] }
              : playlist,
          ),
        }),

      removeTrackFromPlaylist: (playlistId, trackId) =>
        set({
          playlists: get().playlists.map((playlist) =>
            playlist.id === playlistId
              ? { ...playlist, trackIds: playlist.trackIds.filter((id) => id !== trackId) }
              : playlist,
          ),
        }),

      setRepeat: (repeat) => set({ repeat }),
      toggleShuffle: () => set({ shuffle: !get().shuffle }),

      addReference: (input) => {
        const url = input.url.trim();
        let valid = false;
        try {
          const parsed = new URL(url);
          valid =
            ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(parsed.hostname) &&
            (parsed.protocol === 'https:' || parsed.protocol === 'http:');
        } catch {
          valid = false;
        }
        if (!valid) return false;
        set({
          references: [
            {
              id: uid('music-ref'),
              title: input.title.trim() || 'Referência musical',
              ...(input.artist?.trim() ? { artist: input.artist.trim() } : {}),
              url,
              addedAt: new Date().toISOString(),
            },
            ...get().references,
          ],
        });
        return true;
      },

      removeReference: (id) => set({ references: get().references.filter((item) => item.id !== id) }),

      resetMusic: () => set({ ...initial }),
    }),
    { name: 'mind.music', storage: mindStorage, version: 1 },
  ),
);
