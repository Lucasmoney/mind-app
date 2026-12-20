import type { PrismaClient } from '@prisma/client';

export function createMusicRepository(prisma: PrismaClient) {
  return {
    listTracks(input: { q?: string; take: number; skip: number }) {
      return prisma.musicTrack.findMany({
        where: input.q
          ? {
              OR: [
                { title: { contains: input.q, mode: 'insensitive' } },
                { artist: { contains: input.q, mode: 'insensitive' } },
                { album: { contains: input.q, mode: 'insensitive' } },
              ],
            }
          : {},
        orderBy: [{ artist: 'asc' }, { title: 'asc' }],
        take: input.take,
        skip: input.skip,
      });
    },
    countTracks(q?: string) {
      return prisma.musicTrack.count({
        where: q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { artist: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {},
      });
    },
    findTrack(id: string) {
      return prisma.musicTrack.findUnique({ where: { id } });
    },

    listPlaylists(userId: string) {
      return prisma.playlist.findMany({
        where: { userId },
        orderBy: [{ system: 'desc' }, { createdAt: 'asc' }],
        include: { items: { orderBy: { position: 'asc' }, include: { track: true } } },
      });
    },
    findPlaylist(userId: string, id: string) {
      return prisma.playlist.findFirst({
        where: { id, userId },
        include: { items: { orderBy: { position: 'asc' }, include: { track: true } } },
      });
    },
    createPlaylist(userId: string, data: { name: string; description?: string }) {
      return prisma.playlist.create({ data: { userId, ...data }, include: { items: true } });
    },
    updatePlaylist(id: string, data: { name?: string; description?: string }) {
      return prisma.playlist.update({ where: { id }, data, include: { items: true } });
    },
    deletePlaylist(id: string) {
      return prisma.playlist.delete({ where: { id } });
    },
    addItem(playlistId: string, trackId: string, position: number) {
      return prisma.playlistItem.create({ data: { playlistId, trackId, position }, include: { track: true } });
    },
    findItem(playlistId: string, itemId: string) {
      return prisma.playlistItem.findFirst({ where: { id: itemId, playlistId } });
    },
    removeItem(itemId: string) {
      return prisma.playlistItem.delete({ where: { id: itemId } });
    },

    listReferences(userId: string) {
      return prisma.musicReference.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
    },
    findReference(id: string) {
      return prisma.musicReference.findUnique({ where: { id } });
    },
    createReference(userId: string, data: { title: string; artist?: string; url: string }) {
      return prisma.musicReference.create({
        data: {
          userId,
          title: data.title,
          ...(data.artist ? { artist: data.artist } : {}),
          url: data.url,
          source: 'external_youtube_music',
        },
      });
    },
    deleteReference(id: string) {
      return prisma.musicReference.delete({ where: { id } });
    },
  };
}

export type MusicRepository = ReturnType<typeof createMusicRepository>;
