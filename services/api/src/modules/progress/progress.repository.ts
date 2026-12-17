import type { PrismaClient } from '@prisma/client';

export function createProgressRepository(prisma: PrismaClient) {
  return {
    findVideo(id: string) {
      return prisma.video.findUnique({ where: { id } });
    },

    upsert(userId: string, videoId: string, data: {
      positionSeconds: number;
      durationSeconds: number;
      completed: boolean;
      foregroundSeconds: number;
      backgroundSeconds: number;
    }) {
      return prisma.watchProgress.upsert({
        where: { userId_videoId: { userId, videoId } },
        create: { userId, videoId, ...data },
        update: data,
      });
    },

    findByVideo(userId: string, videoId: string) {
      return prisma.watchProgress.findUnique({ where: { userId_videoId: { userId, videoId } } });
    },

    listHistory(userId: string, input: { take: number; skip: number }) {
      return prisma.watchProgress.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        take: input.take,
        skip: input.skip,
        include: { video: { include: { channel: true } } },
      });
    },

    countHistory(userId: string) {
      return prisma.watchProgress.count({ where: { userId } });
    },
  };
}

export type ProgressRepository = ReturnType<typeof createProgressRepository>;
