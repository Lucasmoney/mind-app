import type { PrismaClient } from '@prisma/client';
import type { YoutubeChannelMetadata, YoutubeVideoMetadata } from '../../providers/youtube.js';
import { clickbaitScore, mapYoutubeCategory } from '../../providers/youtube.js';

export function createVideoRepository(prisma: PrismaClient) {
  return {
    findById(id: string) {
      return prisma.video.findFirst({
        where: { OR: [{ id }, { youtubeId: id }] },
        include: { channel: true },
      });
    },

    findChannelById(channelId: string) {
      return prisma.channel.findFirst({
        where: { OR: [{ id: channelId }, { youtubeId: channelId }] },
      });
    },

    findMany(input: {
      where: Record<string, unknown>;
      skip: number;
      take: number;
    }) {
      return prisma.video.findMany({
        where: input.where,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        skip: input.skip,
        take: input.take,
        include: { channel: true },
      });
    },

    count(where: Record<string, unknown>) {
      return prisma.video.count({ where });
    },

    listForRecommendation(take: number, where: Record<string, unknown> = {}) {
      return prisma.video.findMany({ where, orderBy: [{ publishedAt: 'desc' }], take });
    },

    findPreferences(userId: string) {
      return prisma.userPreferences.findUnique({ where: { userId } });
    },

    async findSignals(userId: string) {
      const [watched, saved] = await Promise.all([
        prisma.watchProgress.findMany({ where: { userId }, select: { videoId: true } }),
        prisma.savedVideo.findMany({ where: { userId }, select: { videoId: true, list: true } }),
      ]);
      return {
        watchedVideoIds: watched.map((row) => row.videoId),
        savedVideoIds: saved.map((row) => row.videoId),
        likedVideoIds: saved.filter((row) => row.list === 'favorites').map((row) => row.videoId),
      };
    },

    upsertChannelFromYoutube(meta: YoutubeChannelMetadata) {
      return prisma.channel.upsert({
        where: { youtubeId: meta.youtubeId },
        create: {
          youtubeId: meta.youtubeId,
          name: meta.name,
          handle: meta.handle ?? null,
          description: meta.description ?? null,
          avatarSeed: meta.youtubeId,
          avatarUrl: meta.avatarUrl ?? null,
          subscriberCount: meta.subscriberCount ?? null,
          videoCount: meta.videoCount ?? null,
        },
        update: {
          name: meta.name,
          ...(meta.handle ? { handle: meta.handle } : {}),
          ...(meta.description ? { description: meta.description } : {}),
          ...(meta.avatarUrl ? { avatarUrl: meta.avatarUrl } : {}),
          ...(meta.subscriberCount !== undefined ? { subscriberCount: meta.subscriberCount } : {}),
          ...(meta.videoCount !== undefined ? { videoCount: meta.videoCount } : {}),
        },
      });
    },

    /** Cache official metadata so the expensive search call happens once. */
    upsertFromYoutube(meta: YoutubeVideoMetadata, extraCategoryIds: string[] = []) {
      const categoryIds = [
        ...new Set([...mapYoutubeCategory(meta.youtubeCategoryId), ...extraCategoryIds.map((id) => id.trim()).filter(Boolean)]),
      ];
      const kind =
        meta.youtubeCategoryId === '10'
          ? 'music'
          : meta.youtubeCategoryId === '20'
            ? 'gameplay'
            : meta.youtubeCategoryId === '24'
              ? 'entertainment'
              : 'educational';

      return prisma.$transaction(async (tx) => {
        const channel = await tx.channel.upsert({
          where: { youtubeId: meta.channelYoutubeId },
          create: {
            youtubeId: meta.channelYoutubeId,
            name: meta.channelName,
            avatarSeed: meta.channelYoutubeId,
          },
          update: { name: meta.channelName },
        });
        return tx.video.upsert({
          where: { youtubeId: meta.youtubeId },
          create: {
            youtubeId: meta.youtubeId,
            title: meta.title,
            channelId: channel.id,
            channelName: channel.name,
            description: meta.description,
            durationSeconds: meta.durationSeconds,
            categoryIds,
            kind,
            publishedAt: new Date(meta.publishedAt),
            ...(meta.thumbnailUrl ? { thumbnailUrl: meta.thumbnailUrl } : {}),
            ...(meta.viewCount !== undefined ? { viewCount: meta.viewCount } : {}),
            ...(meta.likeCount !== undefined ? { likeCount: meta.likeCount } : {}),
            isShort: meta.isShort,
            clickbaitScore: clickbaitScore(meta.title),
            language: 'pt',
          },
          update: {
            title: meta.title,
            description: meta.description,
            durationSeconds: meta.durationSeconds,
            channelName: channel.name,
            ...(categoryIds.length > 0 ? { categoryIds } : {}),
            ...(meta.thumbnailUrl ? { thumbnailUrl: meta.thumbnailUrl } : {}),
            ...(meta.viewCount !== undefined ? { viewCount: meta.viewCount } : {}),
            ...(meta.likeCount !== undefined ? { likeCount: meta.likeCount } : {}),
            isShort: meta.isShort,
            clickbaitScore: clickbaitScore(meta.title),
          },
          include: { channel: true },
        });
      });
    },
  };
}

export type VideoRepository = ReturnType<typeof createVideoRepository>;
