import { z } from 'zod';

export const idParamsSchema = z.object({ id: z.string().min(1).max(100) });

const questionBase = {
  prompt: z.string().trim().min(1).max(1000),
  explanation: z.string().trim().max(2000).default(''),
  timestampSeconds: z.number().int().min(0).max(1_000_000).optional(),
};

const questionSchema = z.discriminatedUnion('type', [
  z.object({
    ...questionBase,
    type: z.literal('multiple_choice'),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(8),
    correctOptionIndex: z.number().int().min(0).max(7),
  }),
  z.object({ ...questionBase, type: z.literal('true_false'), correct: z.boolean() }),
  z.object({ ...questionBase, type: z.literal('open'), expectedIdeas: z.array(z.string().max(300)).max(20).default([]) }),
]);

export const quizCreateSchema = z.object({
  videoId: z.string().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Dê um título ao quiz.').max(200),
  questions: z.array(questionSchema).min(1).max(50),
});

export const quizQuerySchema = z.object({
  videoId: z.string().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const attemptCreateSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(100),
        optionIndex: z.number().int().min(0).max(7).optional(),
        boolean: z.boolean().optional(),
        text: z.string().max(5000).optional(),
      }),
    )
    .min(1)
    .max(100),
});
