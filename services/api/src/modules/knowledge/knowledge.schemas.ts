import { z } from 'zod';

const paging = { limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).default(0) };

export const idParamsSchema = z.object({ id: z.string().min(1).max(100) });

export const conceptCreateSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao conceito.').max(160),
  explanation: z.string().trim().min(1, 'Explique o conceito.').max(5000),
  origin: z.string().trim().max(300).optional(),
  categoryId: z.string().trim().max(80).optional(),
  videoIds: z.array(z.string().min(1).max(100)).max(20).default([]),
  note: z.string().trim().max(5000).optional(),
});
export const conceptUpdateSchema = conceptCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });

export const conceptQuerySchema = z.object({
  categoryId: z.string().trim().max(80).optional(),
  q: z.string().trim().max(120).optional(),
  ...paging,
});

export const connectionCreateSchema = z
  .object({
    fromConceptId: z.string().min(1).max(100),
    toConceptId: z.string().min(1).max(100),
    relation: z.string().trim().min(1, 'Descreva a relação.').max(200),
    status: z.enum(['suggested', 'accepted', 'rejected']).default('accepted'),
    createdBy: z.enum(['user', 'ai']).default('user'),
  })
  .refine((value) => value.fromConceptId !== value.toConceptId, {
    message: 'Um conceito não pode se conectar a si mesmo.',
  });

export const connectionUpdateSchema = z
  .object({
    status: z.enum(['suggested', 'accepted', 'rejected']).optional(),
    relation: z.string().trim().min(1).max(200).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });

export const connectionQuerySchema = z.object({
  status: z.enum(['suggested', 'accepted', 'rejected']).optional(),
  ...paging,
});

export const evidenceCreateSchema = z.object({
  kind: z.enum(['project', 'application', 'explanation']),
  categoryId: z.string().min(1).max(80),
  label: z.string().trim().max(200).optional(),
  sourceId: z.string().min(1).max(100).optional(),
});
