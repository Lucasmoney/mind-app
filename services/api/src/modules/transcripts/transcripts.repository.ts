import type { PrismaClient } from '@prisma/client';

export function createTranscriptRepository(prisma: PrismaClient) {
  return {
    findVideo(id: string) {
      return prisma.video.findUnique({ where: { id } });
    },
    upsert(userId: string, videoId: string, data: { segments: object; language?: string }) {
      return prisma.transcript.upsert({
        where: { userId_videoId: { userId, videoId } },
        create: { userId, videoId, source: 'user_provided', ...data },
        update: { ...data, source: 'user_provided' },
      });
    },
    find(userId: string, videoId: string) {
      return prisma.transcript.findUnique({ where: { userId_videoId: { userId, videoId } } });
    },
    remove(userId: string, videoId: string) {
      return prisma.transcript.deleteMany({ where: { userId, videoId } });
    },
  };
}

export type TranscriptRepository = ReturnType<typeof createTranscriptRepository>;
