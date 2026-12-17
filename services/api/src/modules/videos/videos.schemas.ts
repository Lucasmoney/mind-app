import { z } from 'zod';

export const listVideosQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  categoryId: z.string().trim().max(80).optional(),
  channelId: z.string().trim().max(100).optional(),
  order: z.enum(['relevance', 'date', 'viewCount']).default('relevance'),
  videoDuration: z.enum(['any', 'short', 'medium', 'long']).default('any'),
  publishedAfter: z.string().datetime().optional(),
  pageToken: z.string().trim().max(300).optional(),
  relevanceLanguage: z.string().trim().min(2).max(10).optional(),
  limit: z.coerce.number().int().min(1).max(24).default(12),
  offset: z.coerce.number().int().min(0).default(0),
});

export const recommendedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export const videoIdParamsSchema = z.object({
  id: z.string().min(1).max(100),
});

export type ListVideosQuery = z.infer<typeof listVideosQuerySchema>;
