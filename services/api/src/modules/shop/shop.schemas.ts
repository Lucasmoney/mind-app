import { z } from 'zod';

export const shopQuerySchema = z.object({
  kind: z.enum(['equipment', 'pet']).optional(),
});

export const inventoryQuerySchema = z.object({
  kind: z.enum(['equipment', 'pet', 'egg', 'potion', 'cosmetic']).optional(),
});

export const equipSchema = z.object({ equipped: z.boolean() });

export const idParamsSchema = z.object({ id: z.string().min(1).max(100) });

export const personalRewardCreateSchema = z.object({
  title: z.string().trim().min(1, 'Dê um nome à recompensa.').max(120),
  costCoins: z.number().int().min(1).max(1_000_000),
  icon: z.string().trim().min(1).max(40).default('gift'),
});

export const personalRewardUpdateSchema = personalRewardCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });
