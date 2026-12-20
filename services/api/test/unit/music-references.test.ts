import { describe, expect, it, vi } from 'vitest';
import {
  isValidYoutubeMusicUrl,
  musicReferenceCreateSchema,
} from '../../src/modules/music/music.schemas.js';
import { createMusicService } from '../../src/modules/music/music.service.js';
import type { MusicRepository } from '../../src/modules/music/music.repository.js';

function fakeMusicRepo() {
  const refs: {
    id: string;
    userId: string;
    title: string;
    artist: string | null;
    url: string;
    source: 'external_youtube_music';
    createdAt: Date;
  }[] = [];
  let seq = 0;

  const repo: MusicRepository = {
    listTracks: vi.fn(async () => []),
    countTracks: vi.fn(async () => 0),
    findTrack: vi.fn(async () => null),
    listPlaylists: vi.fn(async () => []),
    findPlaylist: vi.fn(async () => null),
    createPlaylist: vi.fn(),
    updatePlaylist: vi.fn(),
    deletePlaylist: vi.fn(),
    addItem: vi.fn(),
    findItem: vi.fn(),
    removeItem: vi.fn(),
    listReferences: vi.fn(async (userId) => refs.filter((r) => r.userId === userId)),
    findReference: vi.fn(async (id) => refs.find((r) => r.id === id) ?? null),
    createReference: vi.fn(async (userId, data) => {
      const row = {
        id: `ref-${++seq}`,
        userId,
        title: data.title,
        artist: data.artist ?? null,
        url: data.url,
        source: 'external_youtube_music' as const,
        createdAt: new Date('2026-12-19T12:00:00Z'),
      };
      refs.push(row);
      return row;
    }),
    deleteReference: vi.fn(async (id) => {
      const idx = refs.findIndex((r) => r.id === id);
      const [removed] = refs.splice(idx, 1);
      return removed!;
    }),
  } as unknown as MusicRepository;

  return repo;
}

describe('external YouTube Music references', () => {
  it('validates HTTPS URLs for music.youtube.com and www.youtube.com only', () => {
    expect(isValidYoutubeMusicUrl('https://music.youtube.com/watch?v=abc123')).toBe(true);
    expect(isValidYoutubeMusicUrl('https://www.youtube.com/watch?v=abc123')).toBe(true);
    expect(isValidYoutubeMusicUrl('http://music.youtube.com/watch?v=abc123')).toBe(false);
    expect(isValidYoutubeMusicUrl('https://open.spotify.com/track/123')).toBe(false);
    expect(isValidYoutubeMusicUrl('javascript:alert(1)')).toBe(false);

    expect(
      musicReferenceCreateSchema.safeParse({
        title: 'Focus Lo-Fi',
        url: 'http://music.youtube.com/watch?v=abc',
      }).success,
    ).toBe(false);
  });

  it('saves, lists, and deletes owner-scoped external_youtube_music references', async () => {
    const service = createMusicService(fakeMusicRepo());

    const created = await service.saveReference('user-1', {
      title: 'Clair de Lune',
      artist: 'Debussy',
      url: 'https://music.youtube.com/watch?v=123',
    });

    expect(created).toMatchObject({
      title: 'Clair de Lune',
      artist: 'Debussy',
      url: 'https://music.youtube.com/watch?v=123',
      source: 'external_youtube_music',
    });

    const list1 = await service.listReferences('user-1');
    expect(list1.total).toBe(1);
    expect(list1.items[0]?.source).toBe('external_youtube_music');

    const list2 = await service.listReferences('user-2');
    expect(list2.total).toBe(0);

    await expect(service.deleteReference('user-2', created.id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.deleteReference('user-1', created.id)).resolves.toEqual({ deleted: true });

    const after = await service.listReferences('user-1');
    expect(after.total).toBe(0);
  });
});
