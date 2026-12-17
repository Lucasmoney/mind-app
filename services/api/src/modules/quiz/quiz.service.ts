import type { Quiz as QuizRow, QuizQuestion as QuizQuestionRow } from '@prisma/client';
import { scoreQuiz, type Quiz as CoreQuiz, type QuizAnswer, type QuizQuestion } from '@mind/core';
import { notFound } from '../../lib/errors.js';
import { requireOwned } from '../../lib/ownership.js';
import { recordEvidence } from '../knowledge/evidence.js';
import type { QuizRepository } from './quiz.repository.js';

export function toCoreQuestion(row: QuizQuestionRow): QuizQuestion {
  const base = {
    id: row.id,
    prompt: row.prompt,
    explanation: row.explanation,
    ...(row.timestampSeconds !== null ? { timestampSeconds: row.timestampSeconds } : {}),
  };
  switch (row.type) {
    case 'multiple_choice':
      return { ...base, type: 'multiple_choice', options: row.options, correctOptionIndex: row.correctOptionIndex ?? 0 };
    case 'true_false':
      return { ...base, type: 'true_false', correct: row.correct ?? false };
    case 'open':
      return { ...base, type: 'open', expectedIdeas: row.expectedIdeas };
  }
}

export function toCoreQuiz(row: QuizRow & { questions: QuizQuestionRow[] }): CoreQuiz {
  return {
    id: row.id,
    ...(row.videoId ? { videoId: row.videoId } : {}),
    title: row.title,
    questions: row.questions.map(toCoreQuestion),
    createdAt: row.createdAt.toISOString(),
    source: row.source,
  };
}

export interface QuizServiceDeps {
  repository: QuizRepository;
  recordEvidence: (input: {
    userId: string;
    categoryId: string;
    kind: 'quiz' | 'note' | 'explanation' | 'concept' | 'project' | 'application';
    sourceId: string;
    label?: string;
  }) => Promise<void>;
}

/** Same shape as the request schema: a discriminated union, not one loose object. */
export type QuizQuestionInput =
  | { type: 'multiple_choice'; prompt: string; explanation: string; timestampSeconds?: number; options: string[]; correctOptionIndex: number }
  | { type: 'true_false'; prompt: string; explanation: string; timestampSeconds?: number; correct: boolean }
  | { type: 'open'; prompt: string; explanation: string; timestampSeconds?: number; expectedIdeas: string[] };

export function createQuizService(deps: QuizServiceDeps) {
  const { repository } = deps;

  return {
    async createQuiz(
      userId: string,
      input: {
        videoId?: string;
        title: string;
        questions: QuizQuestionInput[];
      },
    ) {
      if (input.videoId && !(await repository.findVideo(input.videoId))) throw notFound('Vídeo');
      const row = await repository.createQuiz(userId, {
        title: input.title,
        ...(input.videoId ? { videoId: input.videoId } : {}),
        questions: input.questions.map((question) => ({
          type: question.type,
          prompt: question.prompt,
          explanation: question.explanation,
          ...(question.timestampSeconds !== undefined ? { timestampSeconds: question.timestampSeconds } : {}),
          options: question.type === 'multiple_choice' ? question.options : [],
          ...(question.type === 'multiple_choice' ? { correctOptionIndex: question.correctOptionIndex } : {}),
          ...(question.type === 'true_false' ? { correct: question.correct } : {}),
          expectedIdeas: question.type === 'open' ? question.expectedIdeas : [],
        })),
      });
      return toCoreQuiz(row);
    },

    async listQuizzes(userId: string, query: { videoId?: string; limit: number; offset: number }) {
      const [rows, total] = await Promise.all([
        repository.listQuizzes(userId, { ...query, take: query.limit, skip: query.offset }),
        repository.countQuizzes(userId, query),
      ]);
      return {
        items: rows.map(toCoreQuiz),
        total,
        nextOffset: query.offset + rows.length < total ? query.offset + rows.length : null,
      };
    },

    async getQuiz(userId: string, id: string) {
      return toCoreQuiz(requireOwned(await repository.findQuiz(userId, id), userId, 'Quiz'));
    },

    async deleteQuiz(userId: string, id: string) {
      requireOwned(await repository.findQuiz(userId, id), userId, 'Quiz');
      await repository.deleteQuiz(id);
      return { deleted: true };
    },

    async attempt(userId: string, quizId: string, answers: QuizAnswer[]) {
      const row = requireOwned(await repository.findQuiz(userId, quizId), userId, 'Quiz');
      const quiz = toCoreQuiz(row);
      const result = scoreQuiz(quiz, answers);
      const attempt = await repository.createAttempt(userId, quizId, answers, result.score, result.maxScore);

      if (row.videoId) {
        const video = row.video;
        const categoryId = video?.categoryIds[0];
        if (categoryId) {
          await deps.recordEvidence({ userId, categoryId, kind: 'quiz', sourceId: attempt.id });
        }
      }
      return { attempt: { id: attempt.id, quizId, score: result.score, maxScore: result.maxScore, percentage: result.percentage, items: result.items, openQuestionIds: result.openQuestionIds, completedAt: attempt.completedAt.toISOString() }, result };
    },

    async listAttempts(userId: string, quizId: string) {
      requireOwned(await repository.findQuiz(userId, quizId), userId, 'Quiz');
      const rows = await repository.listAttempts(userId, quizId);
      return {
        items: rows.map((row) => ({
          id: row.id,
          quizId: row.quizId,
          score: row.score,
          maxScore: row.maxScore,
          answers: row.answers,
          completedAt: row.completedAt.toISOString(),
        })),
      };
    },
  };
}

export type QuizService = ReturnType<typeof createQuizService>;
