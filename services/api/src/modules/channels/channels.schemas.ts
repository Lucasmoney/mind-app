import { z } from 'zod';

export const searchChannelsQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

export const channelIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

export type SearchChannelsQuery = z.infer<typeof searchChannelsQuerySchema>;
