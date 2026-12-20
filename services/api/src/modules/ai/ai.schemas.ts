import { z } from 'zod';
import { videoMetaSchema, type VideoMeta } from '../../lib/youtube-video-meta.js';

export { videoMetaSchema, type VideoMeta };

const videoId = z.string().min(1).max(100);

const inlineTranscriptSchema = z.object({
  segments: z
    .array(
      z.object({
        startSeconds: z.number().min(0).max(10_000_000),
        endSeconds: z.number().min(0).max(10_000_000),
        text: z.string().min(1).max(5000),
      }),
    )
    .min(1)
    .max(5000),
  language: z.string().trim().min(2).max(20).optional(),
});

export const summaryBodySchema = z.object({
  videoId,
  mode: z.enum(['short', 'detailed', 'beginner', 'deep']).default('short'),
  transcript: inlineTranscriptSchema.optional(),
  videoMeta: videoMetaSchema.optional(),
  save: z.boolean().default(true),
});

export const explainBodySchema = z.object({
  videoId,
  concept: z.string().trim().min(1, 'Informe o conceito.').max(300),
  style: z
    .enum(['simple', 'examples', 'analogy', 'how_it_works', 'compare', 'step_by_step'])
    .default('simple'),
  transcript: inlineTranscriptSchema.optional(),
  videoMeta: videoMetaSchema.optional(),
});

export const chatBodySchema = z.object({
  videoId,
  question: z.string().trim().min(1, 'Escreva a pergunta.').max(2000),
  conversationId: z.string().min(1).max(100).optional(),
  transcript: inlineTranscriptSchema.optional(),
  videoMeta: videoMetaSchema.optional(),
});

export const mindMapBodySchema = z.object({
  videoId,
  transcript: inlineTranscriptSchema.optional(),
  videoMeta: videoMetaSchema.optional(),
});
export const quizBodySchema = z.object({
  videoId,
  transcript: inlineTranscriptSchema.optional(),
  videoMeta: videoMetaSchema.optional(),
});
export const applyTodayBodySchema = z.object({
  videoId,
  transcript: inlineTranscriptSchema.optional(),
  videoMeta: videoMetaSchema.optional(),
});

export const compareBodySchema = z.object({
  videoIds: z.array(videoId).min(2, 'Compare pelo menos dois vídeos.').max(4),
  question: z.string().trim().max(500).optional(),
  transcripts: z.array(inlineTranscriptSchema.extend({ videoId })).max(4).optional(),
});

export const conversationParamsSchema = z.object({ id: z.string().min(1).max(100) });

export type SummaryBody = z.infer<typeof summaryBodySchema>;
export type ExplainBody = z.infer<typeof explainBodySchema>;
export type ChatBody = z.infer<typeof chatBodySchema>;
export type MindMapBody = z.infer<typeof mindMapBodySchema>;
export type QuizBody = z.infer<typeof quizBodySchema>;
export type ApplyTodayBody = z.infer<typeof applyTodayBodySchema>;
export type CompareBody = z.infer<typeof compareBodySchema>;
export type InlineTranscript = z.infer<typeof inlineTranscriptSchema>;
