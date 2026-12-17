import { z } from 'zod';
import { REWARD_ACTIVITIES } from '../../lib/activities.js';

export const generateMissionsSchema = z.object({ kind: z.enum(['daily', 'weekly']) });

export const listMissionsQuerySchema = z.object({ kind: z.enum(['daily', 'weekly']).optional() });

export const missionIdParamsSchema = z.object({ id: z.string().min(1).max(100) });

export const advanceMissionSchema = z.object({
  activity: z.enum(REWARD_ACTIVITIES),
  contentId: z.string().min(1).max(100),
});
