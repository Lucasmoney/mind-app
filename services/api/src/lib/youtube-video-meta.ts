import type { PrismaClient, Video } from '@prisma/client';
import { z } from 'zod';
import { clickbaitScore } from '../providers/youtube.js';
import { notFound } from './errors.js';

export const videoMetaSchema = z.object({
  title: z.string().trim().min(1).max(300),
  channelId: z.string().trim().min(1).max(120).optional(),
  channelName: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10_000).optional(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
  thumbnailUrl: z.string().url().max(1000).optional(),
  language: z.string().trim().min(2).max(20).optional(),
});

export type VideoMeta = z.infer<typeof videoMetaSchema>;

const YOUTUBE_OEMBED_TIMEOUT_MS = 4000;
const FALLBACK_CHANNEL_ID = 'youtube-external';

/** Extract the 11-character YouTube video id from `yt-<id>` or `<id>`, else null. */
export function extractYoutubeVideoId(videoId: string): string | null {
  const match = /^(?:yt-)?([A-Za-z0-9_-]{11})$/.exec(videoId.trim());
  return match ? match[1]! : null;
}

export async function findVideoByIdOrYoutubeId(prisma: PrismaClient, id: string): Promise<Video | null> {
  const rawYoutubeId = extractYoutubeVideoId(id);
  if (!rawYoutubeId) {
    return prisma.video.findUnique({ where: { id } });
  }
  return prisma.video.findFirst({
    where: { OR: [{ id }, { youtubeId: rawYoutubeId }] },
  });
}

/** Fetch public metadata via the official keyless YouTube oEmbed endpoint. */
export async function fetchYoutubeOEmbed(
  rawYoutubeId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<VideoMeta | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(rawYoutubeId)}`;
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(YOUTUBE_OEMBED_TIMEOUT_MS) });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      title?: unknown;
      author_name?: unknown;
      thumbnail_url?: unknown;
    };
    if (typeof data.title !== 'string' || !data.title.trim()) return null;
    return {
      title: data.title.trim().slice(0, 300),
      ...(typeof data.author_name === 'string' && data.author_name.trim()
        ? { channelName: data.author_name.trim().slice(0, 200) }
        : {}),
      ...(typeof data.thumbnail_url === 'string' && data.thumbnail_url.trim()
        ? { thumbnailUrl: data.thumbnail_url.trim().slice(0, 1000) }
        : {}),
    };
  } catch {
    return null;
  }
}

/** Persist a Channel + Video row so AI artifacts and transcripts satisfy foreign keys. */
export async function upsertVideoRecord(prisma: PrismaClient, videoId: string, meta: VideoMeta): Promise<Video> {
  const rawYoutubeId = extractYoutubeVideoId(videoId);
  const explicitChannelId = meta.channelId?.trim();
  const channelKey = explicitChannelId || FALLBACK_CHANNEL_ID;
  const channelName = meta.channelName?.trim() || 'YouTube';
  const title = meta.title.trim();
  const description = meta.description ?? '';
  const durationSeconds = meta.durationSeconds ?? 0;
  const thumbnailUrl =
    meta.thumbnailUrl ?? (rawYoutubeId ? `https://i.ytimg.com/vi/${rawYoutubeId}/hqdefault.jpg` : null);

  return prisma.$transaction(async (tx) => {
    if (rawYoutubeId) {
      const existingByYoutube = await tx.video.findUnique({ where: { youtubeId: rawYoutubeId } });
      if (existingByYoutube && existingByYoutube.id !== videoId) {
        return existingByYoutube;
      }
    }

    const existingChannel = await tx.channel.findFirst({
      where: { OR: [{ id: channelKey }, { youtubeId: channelKey }] },
    });
    const channel =
      existingChannel ??
      (await tx.channel.upsert({
        where: { id: channelKey },
        create: {
          id: channelKey,
          youtubeId: explicitChannelId || null,
          name: channelName,
          avatarSeed: channelKey,
        },
        update: {},
      }));

    return tx.video.upsert({
      where: { id: videoId },
      create: {
        id: videoId,
        youtubeId: rawYoutubeId,
        title,
        channelId: channel.id,
        channelName: meta.channelName?.trim() || channel.name,
        description,
        thumbnailUrl,
        durationSeconds,
        publishedAt: new Date(),
        isShort: durationSeconds > 0 && durationSeconds <= 60,
        clickbaitScore: clickbaitScore(title),
        ...(meta.language ? { language: meta.language } : {}),
      },
      update: {
        title,
        channelName: meta.channelName?.trim() || channel.name,
        ...(meta.description !== undefined ? { description } : {}),
        ...(meta.durationSeconds !== undefined ? { durationSeconds } : {}),
        ...(meta.thumbnailUrl !== undefined ? { thumbnailUrl: meta.thumbnailUrl } : {}),
        ...(meta.language ? { language: meta.language } : {}),
      },
    });
  });
}

/**
 * Resolve a video from DB, or auto-upsert it from explicit `videoMeta` or official
 * YouTube oEmbed when `videoId` is a valid YouTube ID (`yt-<11chars>` or `<11chars>`).
 */
export async function resolveOrUpsertVideo<TVideo extends { id: string }>(options: {
  videoId: string;
  videoMeta?: VideoMeta;
  findVideo: (id: string) => Promise<TVideo | null>;
  upsertVideoForAi?: (videoId: string, meta: VideoMeta) => Promise<TVideo>;
  fetchImpl?: typeof fetch;
}): Promise<TVideo> {
  const existing = await options.findVideo(options.videoId);
  if (existing) return existing;

  if (options.upsertVideoForAi) {
    if (options.videoMeta) {
      return options.upsertVideoForAi(options.videoId, options.videoMeta);
    }

    const rawYoutubeId = extractYoutubeVideoId(options.videoId);
    if (rawYoutubeId) {
      const oembedMeta = await fetchYoutubeOEmbed(rawYoutubeId, options.fetchImpl);
      if (oembedMeta) {
        return options.upsertVideoForAi(options.videoId, oembedMeta);
      }
    }
  }

  throw notFound('Vídeo');
}
