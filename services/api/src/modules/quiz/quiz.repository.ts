import type { PrismaClient } from '@prisma/client';

export function createQuizRepository(prisma: PrismaClient) {
  return {
    findVideo(id: string) {
      return prisma.video.findUnique({ where: { id } });
    },

    createQuiz(
      userId: string,
      data: {
        title: string;
        videoId?: string;
        questions: {
          type: 'multiple_choice' | 'true_false' | 'open';
          prompt: string;
          explanation: string;
          timestampSeconds?: number;
          options: string[];
          correctOptionIndex?: number;
          correct?: boolean;
          expectedIdeas: string[];
        }[];
      },
    ) {
      return prisma.quiz.create({
        data: {
          userId,
          title: data.title,
          ...(data.videoId ? { videoId: data.videoId } : {}),
          source: 'user',
          questions: {
            create: data.questions.map((question, index) => ({
              type: question.type,
              prompt: question.prompt,
              explanation: question.explanation,
              ...(question.timestampSeconds !== undefined ? { timestampSeconds: question.timestampSeconds } : {}),
              options: question.options,
              ...(question.correctOptionIndex !== undefined ? { correctOptionIndex: question.correctOptionIndex } : {}),
              ...(question.correct !== undefined ? { correct: question.correct } : {}),
              expectedIdeas: question.expectedIdeas,
              position: index,
            })),
          },
        },
        include: { questions: { orderBy: { position: 'asc' } } },
      });
    },

    listQuizzes(userId: string, input: { videoId?: string; take: number; skip: number }) {
      return prisma.quiz.findMany({
        where: { userId, ...(input.videoId ? { videoId: input.videoId } : {}) },
        orderBy: { createdAt: 'desc' },
        take: input.take,
        skip: input.skip,
        include: { questions: { orderBy: { position: 'asc' } } },
      });
    },

    countQuizzes(userId: string, input: { videoId?: string }) {
      return prisma.quiz.count({ where: { userId, ...(input.videoId ? { videoId: input.videoId } : {}) } });
    },

    findQuiz(userId: string, id: string) {
      return prisma.quiz.findFirst({
        where: { id, userId },
        include: { questions: { orderBy: { position: 'asc' } }, video: true },
      });
    },

    deleteQuiz(id: string) {
      return prisma.quiz.delete({ where: { id } });
    },

    createAttempt(userId: string, quizId: string, answers: object, score: number, maxScore: number) {
      return prisma.quizAttempt.create({ data: { userId, quizId, answers, score, maxScore } });
    },

    listAttempts(userId: string, quizId: string) {
      return prisma.quizAttempt.findMany({
        where: { userId, quizId },
        orderBy: { completedAt: 'desc' },
        take: 50,
      });
    },
  };
}

export type QuizRepository = ReturnType<typeof createQuizRepository>;
