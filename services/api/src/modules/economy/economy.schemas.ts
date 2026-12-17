import { z } from 'zod';
import { REWARD_ACTIVITIES } from '../../lib/activities.js';

export const YOUTUBE_RESTRICTED_ACTIVITY_ALIASES = [
  'like',
  'share',
  'subscribe',
  'comment',
  'youtube_watch',
  'youtube_like',
  'youtube_share',
  'youtube_subscribe',
  'youtube_comment',
] as const;

export const rewardSchema = z.object({
  activity: z.enum([...REWARD_ACTIVITIES, ...YOUTUBE_RESTRICTED_ACTIVITY_ALIASES]),
  contentId: z.string().min(1).max(100),
});

export const purchaseSchema = z.object({
  kind: z.enum(['equipment', 'pet']),
  itemId: z.string().min(1).max(100),
});

export const redeemSchema = z.object({
  rewardId: z.string().min(1).max(100),
  /** Optional client key so a retried request cannot charge twice. */
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export const ledgerQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().min(1).max(100).optional(),
  currency: z.enum(['xp', 'coins']).optional(),
});
