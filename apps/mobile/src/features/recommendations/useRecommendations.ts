import { useMemo } from 'react';
import { recommend } from '@mind/core';
import { VIDEOS } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useLibraryStore } from '@/state/library';

/** Bounded recommendations. No feed, no autoplay, no watch-time maximizer. */
export function useRecommendations(limit = 6) {
  const preferences = useProfileStore((state) => state.preferences);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const progress = useLibraryStore((state) => state.progress);

  return useMemo(() => {
    const savedVideoIds = savedVideos.map((entry) => entry.videoId);
    return recommend(
      VIDEOS,
      {
        favoriteCategoryIds: preferences.favoriteCategoryIds,
        hiddenCategoryIds: preferences.hiddenCategoryIds,
        hiddenChannelIds: preferences.hiddenChannelIds,
        trustedChannelIds: preferences.trustedChannelIds,
        blockedKeywords: preferences.blockedKeywords,
        hideShorts: preferences.hideShorts,
        hideKids: preferences.hideKids,
        prioritizeEducational: preferences.prioritizeEducational,
        reduceEntertainment: preferences.reduceEntertainment,
        mix: preferences.mix,
      },
      {
        watchedVideoIds: Object.keys(progress),
        likedVideoIds: savedVideos.filter((entry) => entry.list === 'favorites').map((entry) => entry.videoId),
        savedVideoIds,
      },
      limit,
    );
  }, [preferences, savedVideos, progress, limit]);
}
