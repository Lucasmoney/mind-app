import { z } from 'zod';

export const updateMeSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Informe seu nome.').max(60).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para atualizar.' });

export const preferencesSchema = z.object({
  favoriteCategoryIds: z.array(z.string().min(1)).max(100).optional(),
  hiddenCategoryIds: z.array(z.string().min(1)).max(100).optional(),
  hiddenChannelIds: z.array(z.string().min(1)).max(200).optional(),
  blockedKeywords: z.array(z.string().min(1)).max(200).optional(),
  trustedChannelIds: z.array(z.string().min(1)).max(200).optional(),
  hideShorts: z.boolean().optional(),
  hideKids: z.boolean().optional(),
  prioritizeEducational: z.boolean().optional(),
  reduceEntertainment: z.boolean().optional(),
  mix: z
    .object({
      knowledge: z.number().min(0).max(100),
      discovery: z.number().min(0).max(100),
      entertainment: z.number().min(0).max(100),
    })
    .optional(),
  autoplay: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  reminderHour: z.number().int().min(0).max(23).nullable().optional(),
  theme: z.literal('dark').optional(),
});

export type PreferencesInput = z.infer<typeof preferencesSchema>;
