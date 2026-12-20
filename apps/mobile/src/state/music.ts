import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MusicReference as CoreMusicReference, Playlist } from '@mind/core';
import { mindStorage } from '@/data/local/storage';
import { SYSTEM_PLAYLISTS } from '@/data/demo/music';
import { uid } from '@/lib/format';
import { deleteMusicReferenceRemote, pushMusicReference } from '@/services/syncBridge';

type RepeatMode = 'off' | 'one' | 'all';

export type MusicReference = CoreMusicReference;

const YOUTUBE_MUSIC_HOSTS = new Set([
  'music.youtube.com',
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
]);

export function normalizeYoutubeMusicUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be' && parsed.pathname.length > 1) {
      return `https://music.youtube.com/watch?v=${parsed.pathname.slice(1)}`;
    }
    if (!YOUTUBE_MUSIC_HOSTS.has(host)) return null;
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  }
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
  moveReferenceUp: (id: string) => void;
  replaceReference: (localId: string, remote: MusicReference) => void;
  mergeRemoteReferences: (remote: MusicReference[]) => void;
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
        const normalizedUrl = normalizeYoutubeMusicUrl(input.url);
        if (!normalizedUrl) return false;
        const title = input.title.trim() || 'Referência musical';
        const artist = input.artist?.trim();
        const localRef: MusicReference = {
          id: uid('music-ref'),
          title,
          ...(artist ? { artist } : {}),
          url: normalizedUrl,
          source: 'external_youtube_music',
          createdAt: new Date().toISOString(),
        };
        set({
          references: [localRef, ...get().references],
        });
        void pushMusicReference(
          { title, ...(artist ? { artist } : {}), url: normalizedUrl },
          (remote) => get().replaceReference(localRef.id, remote),
        );
        return true;
      },

      removeReference: (id) => {
        set({ references: get().references.filter((item) => item.id !== id) });
        void deleteMusicReferenceRemote(id);
      },

      moveReferenceUp: (id) =>
        set((state) => {
          const idx = state.references.findIndex((item) => item.id === id);
          if (idx <= 0) return state;
          const next = [...state.references];
          const [item] = next.splice(idx, 1);
          if (!item) return state;
          next.splice(idx - 1, 0, item);
          return { references: next };
        }),

      replaceReference: (localId, remote) =>
        set((state) => ({
          references: state.references.map((item) => (item.id === localId ? remote : item)),
        })),

      mergeRemoteReferences: (remote) =>
        set((state) => {
          const byKey = new Map<string, MusicReference>();
          for (const item of remote) byKey.set(item.id, item);
          for (const local of state.references) {
            const migrated: MusicReference = {
              ...local,
              source: 'external_youtube_music',
              createdAt: local.createdAt ?? (local as unknown as { addedAt?: string }).addedAt ?? new Date().toISOString(),
            };
            const dupRemote = remote.find((r) => r.url === migrated.url && r.title === migrated.title);
            if (!dupRemote && !byKey.has(migrated.id)) {
              byKey.set(migrated.id, migrated);
            }
          }
          return { references: [...byKey.values()] };
        }),

      resetMusic: () => set({ ...initial }),
    }),
    { name: 'mind.music', storage: mindStorage, version: 1 },
  ),
);
