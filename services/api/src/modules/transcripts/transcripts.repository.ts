import type { PrismaClient } from '@prisma/client';
import {
  findVideoByIdOrYoutubeId,
  upsertVideoRecord,
  type VideoMeta,
} from '../../lib/youtube-video-meta.js';

export function createTranscriptRepository(prisma: PrismaClient) {
  return {
    findVideo(id: string) {
      return findVideoByIdOrYoutubeId(prisma, id);
    },
    upsertVideoForAi(videoId: string, meta: VideoMeta) {
      return upsertVideoRecord(prisma, videoId, meta);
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
