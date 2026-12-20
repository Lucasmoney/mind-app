import { z } from 'zod';

export const youtubeAuthUrlQuerySchema = z.object({
  redirectUri: z.string().url('redirectUri inválida.').max(2048).optional(),
});

export const youtubeExchangeBodySchema = z.object({
  code: z.string().trim().min(1, 'Código de autorização obrigatório.').max(4096),
  state: z.string().trim().min(1, 'State obrigatório.').max(512),
  redirectUri: z.string().url('redirectUri inválida.').max(2048).optional(),
});

export const youtubeOAuthListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(25),
  pageToken: z.string().trim().min(1).max(2048).optional(),
});

export const youtubeCaptionsParamsSchema = z.object({
  videoId: z.string().trim().min(1, 'videoId obrigatório.').max(128),
});

export const youtubeCaptionsBodySchema = z
  .object({
    language: z.string().trim().min(1).max(32).optional(),
  })
  .optional();

export type YoutubeAuthUrlQuery = z.infer<typeof youtubeAuthUrlQuerySchema>;
export type YoutubeExchangeBody = z.infer<typeof youtubeExchangeBodySchema>;
export type YoutubeOAuthListQuery = z.infer<typeof youtubeOAuthListQuerySchema>;
export type YoutubeCaptionsParams = z.infer<typeof youtubeCaptionsParamsSchema>;
export type YoutubeCaptionsBody = z.infer<typeof youtubeCaptionsBodySchema>;
