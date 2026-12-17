import { z } from 'zod';

export const idParamsSchema = z.object({ id: z.string().min(1).max(100) });
export const itemParamsSchema = z.object({ id: z.string().min(1).max(100), itemId: z.string().min(1).max(100) });
export const videoIdParamsSchema = z.object({ videoId: z.string().min(1).max(100) });

const listEnum = z.enum(['favorites', 'watch_later', 'history']);
const paging = { limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).default(0) };
export const pagingQuerySchema = z.object(paging);

export const savedQuerySchema = z.object({ list: listEnum.default('favorites'), ...paging });
export const saveVideoSchema = z.object({
  videoId: z.string().min(1).max(100),
  list: listEnum.default('favorites'),
});
export const unsaveQuerySchema = z.object({ list: listEnum.default('favorites') });

export const collectionCreateSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome à coleção.').max(80),
  description: z.string().trim().max(500).optional(),
});
export const collectionUpdateSchema = z
  .object({ name: z.string().trim().min(1).max(80).optional(), description: z.string().trim().max(500).nullable().optional() })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });
export const collectionItemSchema = z
  .object({ videoId: z.string().min(1).max(100).optional(), conceptId: z.string().min(1).max(100).optional() })
  .refine((value) => Boolean(value.videoId) !== Boolean(value.conceptId), {
    message: 'Informe exatamente um: videoId ou conceptId.',
  });

export const noteCreateSchema = z.object({
  title: z.string().trim().min(1, 'Dê um título à anotação.').max(200),
  body: z.string().min(1, 'Escreva a anotação.').max(50_000),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  videoId: z.string().min(1).max(100).optional(),
});
export const noteUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    body: z.string().min(1).max(50_000).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });
export const noteQuerySchema = z.object({
  videoId: z.string().min(1).max(100).optional(),
  q: z.string().trim().max(120).optional(),
  ...paging,
});

export const summaryQuerySchema = z.object({ videoId: z.string().min(1).max(100).optional(), ...paging });

const mindMapNodeSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  label: z.string().trim().min(1, 'O nó precisa de um rótulo.').max(200),
  note: z.string().max(2000).optional(),
  parentId: z.string().max(100).optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
});
const mindMapEdgeSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  from: z.string().min(1).max(100),
  to: z.string().min(1).max(100),
  label: z.string().max(200).optional(),
});
export const mindMapCreateSchema = z.object({
  title: z.string().trim().min(1, 'Dê um título ao mapa.').max(120),
  videoId: z.string().min(1).max(100).optional(),
  nodes: z.array(mindMapNodeSchema).min(1).max(200),
  edges: z.array(mindMapEdgeSchema).max(400).optional(),
});
export const mindMapUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    nodes: z.array(mindMapNodeSchema).min(1).max(200).optional(),
    edges: z.array(mindMapEdgeSchema).max(400).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });
