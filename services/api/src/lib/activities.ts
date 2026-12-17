import type { RewardActivity } from '@mind/core';

/** Single source of truth for the reward activities the API accepts. */
export const REWARD_ACTIVITIES = [
  'watch_educational',
  'watch_documentary',
  'watch_philosophy',
  'watch_entertainment',
  'note',
  'mindmap',
  'quiz',
  'apply',
  'project',
] as const satisfies readonly RewardActivity[];

export const WATCH_ACTIVITIES: readonly RewardActivity[] = [
  'watch_educational',
  'watch_documentary',
  'watch_philosophy',
  'watch_entertainment',
];

export function isWatchActivity(activity: RewardActivity): boolean {
  return WATCH_ACTIVITIES.includes(activity);
}
