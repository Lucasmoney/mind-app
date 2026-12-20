import { z } from 'zod';

const paging = {
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
};

const YOUTUBE_MUSIC_HOSTS = new Set([
  'music.youtube.com',
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
]);

export function isValidYoutubeMusicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && YOUTUBE_MUSIC_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export const trackQuerySchema = z.object({ q: z.string().trim().max(120).optional(), ...paging });
export const idParamsSchema = z.object({ id: z.string().min(1).max(100) });
export const itemParamsSchema = z.object({ id: z.string().min(1).max(100), itemId: z.string().min(1).max(100) });

export const playlistCreateSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome à playlist.').max(120),
  description: z.string().trim().max(500).optional(),
});
export const playlistUpdateSchema = playlistCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });
export const playlistItemCreateSchema = z.object({ trackId: z.string().min(1).max(100) });

export const musicReferenceCreateSchema = z.object({
  title: z.string().trim().min(1, 'Informe o título da referência.').max(200),
  artist: z.string().trim().max(120).optional(),
  url: z
    .string()
    .trim()
    .url('URL inválida.')
    .max(2048)
    .refine(isValidYoutubeMusicUrl, {
      message: 'Use uma URL HTTPS válida do YouTube Music (https://music.youtube.com/... ou https://www.youtube.com/...).',
    }),
});

export type MusicReferenceCreate = z.infer<typeof musicReferenceCreateSchema>;
