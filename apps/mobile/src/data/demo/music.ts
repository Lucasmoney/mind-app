import type { MusicTrack, Playlist } from '@mind/core';

/**
 * DEMO MUSIC.
 *
 * There is no public YouTube Music playback API, and MIND does not pretend
 * there is. These are locally bundled instrumental textures played by
 * expo-audio. A licensed provider can be plugged in later through the same
 * MusicTrack shape.
 */

export const MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'm-foco',
    title: 'Foco Profundo',
    artist: 'MIND Studio',
    album: 'Texturas',
    durationSeconds: 24,
    artworkSeed: 'foco',
    audioUri: 'asset:foco',
    source: 'local',
  },
  {
    id: 'm-ambiente',
    title: 'Ambiente Nórdico',
    artist: 'MIND Studio',
    album: 'Texturas',
    durationSeconds: 24,
    artworkSeed: 'ambiente',
    audioUri: 'asset:ambiente',
    source: 'local',
  },
  {
    id: 'm-caminhada',
    title: 'Caminhada Lenta',
    artist: 'MIND Studio',
    album: 'Texturas',
    durationSeconds: 24,
    artworkSeed: 'caminhada',
    audioUri: 'asset:caminhada',
    source: 'local',
  },
  {
    id: 'm-textura',
    title: 'Textura Clássica',
    artist: 'MIND Studio',
    album: 'Texturas',
    durationSeconds: 24,
    artworkSeed: 'textura',
    audioUri: 'asset:textura',
    source: 'local',
  },
];

/** Metro resolves these requires at bundle time. */
export const TRACK_ASSETS: Record<string, number> = {
  'm-foco': require('../../../assets/audio/foco.mp3'),
  'm-ambiente': require('../../../assets/audio/ambiente.mp3'),
  'm-caminhada': require('../../../assets/audio/caminhada.mp3'),
  'm-textura': require('../../../assets/audio/textura.mp3'),
};

export const TRACK_BY_ID: Record<string, MusicTrack> = Object.fromEntries(
  MUSIC_TRACKS.map((track) => [track.id, track]),
);

export const SYSTEM_PLAYLISTS: Playlist[] = [
  { id: 'pl-focus', name: 'Foco', description: 'Texturas longas para trabalhar.', trackIds: ['m-foco', 'm-textura'], createdAt: '2026-01-01T00:00:00.000Z', system: true },
  { id: 'pl-relax', name: 'Relaxamento', description: 'Menos estímulo, mais espaço.', trackIds: ['m-ambiente'], createdAt: '2026-01-01T00:00:00.000Z', system: true },
  { id: 'pl-walk', name: 'Caminhada', description: 'Um passo depois do outro.', trackIds: ['m-caminhada', 'm-ambiente'], createdAt: '2026-01-01T00:00:00.000Z', system: true },
  { id: 'pl-classical', name: 'Clássica', description: 'Textura clássica de demonstração.', trackIds: ['m-textura'], createdAt: '2026-01-01T00:00:00.000Z', system: true },
];

export const MUSIC_DISCLOSURE =
  'Faixas instrumentais de demonstração incluídas no app. Não há integração com YouTube Music: ele não oferece API pública de reprodução.';
