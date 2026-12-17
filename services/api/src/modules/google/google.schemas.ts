import { z } from 'zod';

/** YouTube Data API v3 caps `maxResults` at 50 for subscriptions/playlists. */
export const youtubeListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(50),
  pageToken: z.string().trim().min(1).max(2048).optional(),
});

export type YoutubeListQuery = z.infer<typeof youtubeListQuerySchema>;

/**
 * Callback query. It is parsed leniently on purpose: the browser must always
 * end on a redirect (or a readable HTML page), never on a 400 JSON error.
 */
export const googleCallbackQuerySchema = z.object({
  code: z.string().min(1).max(4096).optional(),
  state: z.string().min(1).max(512).optional(),
  error: z.string().max(200).optional(),
});

export type GoogleCallbackQuery = z.infer<typeof googleCallbackQuerySchema>;
