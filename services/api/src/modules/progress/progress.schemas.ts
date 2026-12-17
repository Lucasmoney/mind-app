import { z } from 'zod';

export const upsertProgressSchema = z.object({
  videoId: z.string().min(1).max(100),
  positionSeconds: z.number().int().min(0).max(100_000_000),
  durationSeconds: z.number().int().min(0).max(100_000_000),
  foregroundSeconds: z.number().int().min(0).max(100_000_000).optional(),
  backgroundSeconds: z.number().int().min(0).max(100_000_000).optional(),
});

export const progressParamsSchema = z.object({
  videoId: z.string().min(1).max(100),
});

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type UpsertProgressInput = z.infer<typeof upsertProgressSchema>;
