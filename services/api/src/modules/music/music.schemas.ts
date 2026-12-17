import { z } from 'zod';

const paging = { limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).default(0) };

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
