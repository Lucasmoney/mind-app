import type { Channel, Video as VideoRow } from '@prisma/client';
import type { Video as CoreVideo } from '@mind/core';

/** One shape for a video everywhere: DB row (and optional channel) → @mind/core Video. */
export function toCoreVideo(video: VideoRow, _channel?: Channel | null): CoreVideo {
  return {
    id: video.id,
    ...(video.youtubeId ? { youtubeId: video.youtubeId } : {}),
    title: video.title,
    channelId: video.channelId,
    channelName: video.channelName,
    description: video.description,
    durationSeconds: video.durationSeconds,
    categoryIds: video.categoryIds,
    kind: video.kind,
    publishedAt: video.publishedAt.toISOString(),
    ...(video.viewCount !== null ? { viewCount: video.viewCount } : {}),
    ...(video.likeCount !== null ? { likeCount: video.likeCount } : {}),
    ...(video.thumbnailUrl ? { thumbnailUrl: video.thumbnailUrl } : {}),
    isShort: video.isShort,
    isKids: video.isKids,
    clickbaitScore: video.clickbaitScore,
    ...(video.language ? { language: video.language } : {}),
    ...(video.isDemo ? { isDemo: true } : {}),
  };
}
