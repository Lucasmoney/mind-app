import type { Channel as ChannelRow, Video as VideoRow } from '@prisma/client';
import type { Channel as CoreChannel, Video as CoreVideo } from '@mind/core';

/** One shape for a video everywhere: DB row (and optional channel) → @mind/core Video. */
export function toCoreVideo(video: VideoRow, _channel?: ChannelRow | null): CoreVideo {
  const thumbnailUrl =
    video.thumbnailUrl ?? (video.youtubeId ? `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg` : undefined);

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
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    isShort: video.isShort,
    isKids: video.isKids,
    clickbaitScore: video.clickbaitScore,
    ...(video.language ? { language: video.language } : {}),
    ...(video.isDemo ? { isDemo: true } : {}),
  };
}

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
