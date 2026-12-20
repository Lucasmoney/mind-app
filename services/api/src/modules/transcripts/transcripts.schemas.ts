import { z } from 'zod';
import { videoMetaSchema } from '../../lib/youtube-video-meta.js';

export const transcriptParamsSchema = z.object({ videoId: z.string().min(1).max(100) });

export const transcriptUploadSchema = z.object({
  videoId: z.string().min(1).max(100),
  /** Raw SRT or VTT file content. */
  content: z.string().min(1),
  language: z.string().trim().min(2).max(20).optional(),
  videoMeta: videoMetaSchema.optional(),
});

export const transcribeYoutubeBodySchema = z.object({
  videoId: z.string().min(1).max(120),
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional(),
  videoMeta: videoMetaSchema.optional(),
  force: z.boolean().optional(),
});

export type TranscribeYoutubeBody = z.infer<typeof transcribeYoutubeBodySchema>;
