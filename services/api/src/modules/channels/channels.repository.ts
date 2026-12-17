import type { Channel as ChannelRow, PrismaClient } from '@prisma/client';
import type { Channel as CoreChannel } from '@mind/core';
import type { YoutubeChannelMetadata } from '../../providers/youtube.js';

export function toCoreChannel(channel: ChannelRow): CoreChannel {
  return {
    id: channel.id,
    name: channel.name,
    ...(channel.handle ? { handle: channel.handle } : {}),
    ...(channel.description ? { description: channel.description } : {}),
    ...(channel.avatarSeed ? { avatarSeed: channel.avatarSeed } : {}),
    ...(channel.avatarUrl ? { avatarUrl: channel.avatarUrl } : {}),
    ...(channel.subscriberCount !== null ? { subscriberCount: channel.subscriberCount } : {}),
    ...(channel.videoCount !== null ? { videoCount: channel.videoCount } : {}),
  };
}

export function createChannelRepository(prisma: PrismaClient) {
  return {
    findById(id: string) {
      return prisma.channel.findFirst({ where: { OR: [{ id }, { youtubeId: id }] } });
    },

    searchByName(q: string, limit: number) {
      return prisma.channel.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        take: limit,
        orderBy: { name: 'asc' },
      });
    },

    upsertFromYoutube(meta: YoutubeChannelMetadata) {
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
  };
}

export type ChannelRepository = ReturnType<typeof createChannelRepository>;
