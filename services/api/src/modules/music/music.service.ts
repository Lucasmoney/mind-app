import type { MusicReference as CoreMusicReference } from '@mind/core';
import { conflict, notFound } from '../../lib/errors.js';
import { requireOwned } from '../../lib/ownership.js';
import { isUniqueViolation } from '../knowledge/evidence.js';
import type { MusicRepository } from './music.repository.js';

/**
 * Music catalog rules (docs/INTEGRATIONS.md §2):
 * only local, licensed or user files for in-app playback. There is no YouTube
 * Music streaming API; users may save external HTTPS references to open in
 * YouTube Music (`source: 'external_youtube_music'`).
 */

export function toCoreTrack(row: {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  durationSeconds: number;
  artworkSeed: string;
  audioUri: string;
  source: 'local' | 'licensed' | 'user';
}) {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    ...(row.album ? { album: row.album } : {}),
    durationSeconds: row.durationSeconds,
    artworkSeed: row.artworkSeed,
    audioUri: row.audioUri,
    source: row.source,
  };
}

export function toCoreMusicReference(row: {
  id: string;
  title: string;
  artist: string | null;
  url: string;
  source: 'external_youtube_music';
  createdAt: Date;
}): CoreMusicReference {
  return {
    id: row.id,
    title: row.title,
    ...(row.artist ? { artist: row.artist } : {}),
    url: row.url,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createMusicService(repository: MusicRepository) {
  return {
    async tracks(query: { q?: string; limit: number; offset: number }) {
      const [rows, total] = await Promise.all([
        repository.listTracks({ ...query, take: query.limit, skip: query.offset }),
        repository.countTracks(query.q),
      ]);
      return {
        items: rows.map(toCoreTrack),
        total,
        nextOffset: query.offset + rows.length < total ? query.offset + rows.length : null,
        integrations: {
          youtubeMusic: {
            available: false,
            reason: 'Não existe YouTube Music API pública. O MIND usa apenas arquivos locais, licenciados ou enviados pelo usuário.',
          },
        },
      };
    },

    async track(id: string) {
      const row = await repository.findTrack(id);
      if (!row) throw notFound('Faixa');
      return toCoreTrack(row);
    },

    async playlists(userId: string) {
      const rows = await repository.listPlaylists(userId);
      return {
        items: rows.map((playlist) => ({
          id: playlist.id,
          name: playlist.name,
          ...(playlist.description ? { description: playlist.description } : {}),
          system: playlist.system,
          createdAt: playlist.createdAt.toISOString(),
          tracks: playlist.items.map((item) => ({ itemId: item.id, ...toCoreTrack(item.track) })),
        })),
      };
    },

    async createPlaylist(userId: string, data: { name: string; description?: string }) {
      return repository.createPlaylist(userId, data);
    },

    async updatePlaylist(userId: string, id: string, data: { name?: string; description?: string }) {
      requireOwned(await repository.findPlaylist(userId, id), userId, 'Playlist');
      return repository.updatePlaylist(id, data);
    },

    async deletePlaylist(userId: string, id: string) {
      requireOwned(await repository.findPlaylist(userId, id), userId, 'Playlist');
      await repository.deletePlaylist(id);
      return { deleted: true };
    },

    async addTrack(userId: string, playlistId: string, trackId: string) {
      const playlist = requireOwned(await repository.findPlaylist(userId, playlistId), userId, 'Playlist');
      if (!(await repository.findTrack(trackId))) throw notFound('Faixa');
      try {
        return await repository.addItem(playlistId, trackId, playlist.items.length);
      } catch (error) {
        if (isUniqueViolation(error)) throw conflict('track_already_in_playlist', 'Esta faixa já está na playlist.');
        throw error;
      }
    },

    async removeTrack(userId: string, playlistId: string, itemId: string) {
      requireOwned(await repository.findPlaylist(userId, playlistId), userId, 'Playlist');
      const item = await repository.findItem(playlistId, itemId);
      if (!item) throw notFound('Faixa da playlist');
      await repository.removeItem(itemId);
      return { deleted: true };
    },

    async listReferences(userId: string) {
      const rows = await repository.listReferences(userId);
      return {
        items: rows.map(toCoreMusicReference),
        total: rows.length,
      };
    },

    async saveReference(userId: string, input: { title: string; artist?: string; url: string }) {
      const row = await repository.createReference(userId, input);
      return toCoreMusicReference(row);
    },

    async deleteReference(userId: string, id: string) {
      requireOwned(await repository.findReference(id), userId, 'Referência musical');
      await repository.deleteReference(id);
      return { deleted: true };
    },
  };
}

export type MusicService = ReturnType<typeof createMusicService>;
