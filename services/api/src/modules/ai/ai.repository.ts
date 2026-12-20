import type { Prisma, PrismaClient } from '@prisma/client';
import type { QuizQuestion } from '@mind/core';
import {
  findVideoByIdOrYoutubeId,
  upsertVideoRecord,
  type VideoMeta,
} from '../../lib/youtube-video-meta.js';

export function createAiRepository(prisma: PrismaClient) {
  return {
    findVideo(id: string) {
      return findVideoByIdOrYoutubeId(prisma, id);
    },

    upsertVideoForAi(videoId: string, meta: VideoMeta) {
      return upsertVideoRecord(prisma, videoId, meta);
    },

    findTranscript(userId: string, videoId: string) {
      return prisma.transcript.findUnique({ where: { userId_videoId: { userId, videoId } } });
    },

    saveSummary(data: {
      userId: string;
      videoId: string;
      mode: 'short' | 'detailed' | 'beginner' | 'deep';
      content: object;
      provider: string;
      model: string;
      basedOnTranscript: boolean;
      transcriptSource: 'official' | 'user_provided' | 'unavailable';
    }) {
      return prisma.summary.create({
        data: { ...data, content: data.content as Prisma.InputJsonValue },
      });
    },

    createConversation(userId: string, data: { videoId?: string; title?: string }) {
      return prisma.aiConversation.create({ data: { userId, ...data } });
    },

    findConversation(userId: string, id: string) {
      return prisma.aiConversation.findFirst({
        where: { id, userId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
    },

    appendMessage(
      conversationId: string,
      data: { role: 'user' | 'assistant' | 'system'; content: string; references?: object },
    ) {
      return prisma.aiMessage.create({
        data: {
          conversationId,
          role: data.role,
          content: data.content,
          ...(data.references ? { references: data.references as Prisma.InputJsonValue } : {}),
        },
      });
    },

    createMindMap(userId: string, data: {
      title: string;
      videoId?: string;
      edges: object;
      nodes: { id: string; label: string; note?: string; parentId?: string }[];
    }) {
      return prisma.mindMap.create({
        data: {
          userId,
          title: data.title,
          ...(data.videoId ? { videoId: data.videoId } : {}),
          source: 'ai',
          edges: data.edges as Prisma.InputJsonValue,
          nodes: {
            create: data.nodes.map((node, index) => ({
              id: node.id,
              label: node.label,
              ...(node.note ? { note: node.note } : {}),
              ...(node.parentId ? { parentId: node.parentId } : {}),
              position: index,
            })),
          },
        },
        include: { nodes: { orderBy: { position: 'asc' } } },
      });
    },

    createQuiz(userId: string, data: { title: string; videoId?: string; questions: QuizQuestion[] }) {
      return prisma.quiz.create({
        data: {
          userId,
          title: data.title,
          ...(data.videoId ? { videoId: data.videoId } : {}),
          source: 'ai',
          questions: {
            create: data.questions.map((question, index) => ({
              type: question.type,
              prompt: question.prompt,
              explanation: question.explanation,
              ...(question.timestampSeconds !== undefined ? { timestampSeconds: question.timestampSeconds } : {}),
              options: question.type === 'multiple_choice' ? question.options : [],
              correctOptionIndex: question.type === 'multiple_choice' ? question.correctOptionIndex : null,
              correct: question.type === 'true_false' ? question.correct : null,
              expectedIdeas: question.type === 'open' ? question.expectedIdeas : [],
              position: index,
            })),
          },
        },
        include: { questions: { orderBy: { position: 'asc' } } },
      });
    },

    saveUsage(data: {
      userId: string;
      task: 'summary' | 'explain' | 'mindmap' | 'chat' | 'quiz' | 'apply_today' | 'compare';
      provider: string;
      model: string;
      inputTokens?: number;
      outputTokens?: number;
      status: 'ok' | 'error' | 'rate_limited';
      errorCode?: string;
    }) {
      return prisma.aiUsage.create({
        data: {
          userId: data.userId,
          task: data.task,
          provider: data.provider,
          model: data.model,
          inputTokens: data.inputTokens ?? 0,
          outputTokens: data.outputTokens ?? 0,
          status: data.status,
          ...(data.errorCode ? { errorCode: data.errorCode } : {}),
        },
      });
    },

    listUsage(userId: string, take: number) {
      return prisma.aiUsage.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take });
    },

    usageToday(userId: string, since: Date) {
      return prisma.aiUsage.aggregate({
        where: { userId, createdAt: { gte: since } },
        _sum: { inputTokens: true, outputTokens: true },
        _count: { _all: true },
      });
    },

    usageByProvider(userId: string) {
      return prisma.aiUsage.groupBy({
        by: ['provider', 'model'],
        where: { userId },
        _sum: { inputTokens: true, outputTokens: true },
        _count: { _all: true },
      });
    },
  };
}

export type AiRepository = ReturnType<typeof createAiRepository>;
