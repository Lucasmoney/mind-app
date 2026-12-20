import type { TranscriptSegment } from '@mind/core';
import {
  createGoogleRepository,
  type GoogleAccountRecord,
  type GoogleAccountTokenUpdate,
  type GoogleAccountUpsert,
  type GoogleRepository,
  type OAuthStateCreate,
  type OAuthStateRecord,
} from '../google/google.repository.js';
import type { PrismaClient } from '@prisma/client';

export type YoutubeOAuthAccountRecord = GoogleAccountRecord;
export type YoutubeOAuthAccountTokenUpdate = GoogleAccountTokenUpdate;
export type YoutubeOAuthAccountUpsert = GoogleAccountUpsert;
export type YoutubeOAuthStateCreate = OAuthStateCreate;
export type YoutubeOAuthStateRecord = OAuthStateRecord;

export interface YoutubeOAuthVideoRecord {
  id: string;
  youtubeId: string | null;
}

export interface YoutubeOAuthTranscriptUpsert {
  userId: string;
  videoId: string;
  language?: string | null;
  segments: TranscriptSegment[];
}

export interface YoutubeOAuthRepository extends GoogleRepository {
  findVideoByIdOrYoutubeId?(idOrYoutubeId: string): Promise<YoutubeOAuthVideoRecord | null>;
  upsertOfficialTranscript?(input: YoutubeOAuthTranscriptUpsert): Promise<void>;
}

export function createYoutubeOAuthRepository(prisma: PrismaClient): YoutubeOAuthRepository {
  const googleRepo = createGoogleRepository(prisma);
  return {
    ...googleRepo,
    async findVideoByIdOrYoutubeId(idOrYoutubeId) {
      if (!prisma.video?.findFirst) return null;
      return prisma.video.findFirst({
        where: { OR: [{ id: idOrYoutubeId }, { youtubeId: idOrYoutubeId }] },
        select: { id: true, youtubeId: true },
      });
    },
    async upsertOfficialTranscript(input) {
      if (!prisma.transcript?.upsert) return;
      await prisma.transcript.upsert({
        where: { userId_videoId: { userId: input.userId, videoId: input.videoId } },
        create: {
          userId: input.userId,
          videoId: input.videoId,
          source: 'official',
          ...(input.language !== undefined ? { language: input.language } : {}),
          segments: input.segments as unknown as object,
        },
        update: {
          source: 'official',
          ...(input.language !== undefined ? { language: input.language } : {}),
          segments: input.segments as unknown as object,
        },
      });
    },
  };
}
