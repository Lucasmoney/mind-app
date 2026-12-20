import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createAiProvider } from '../../providers/ai/index.js';
import { createAiRepository } from './ai.repository.js';
import { createAiService } from './ai.service.js';
import {
  applyTodayBodySchema,
  chatBodySchema,
  compareBodySchema,
  conversationParamsSchema,
  explainBodySchema,
  mindMapBodySchema,
  quizBodySchema,
  summaryBodySchema,
} from './ai.schemas.js';

export interface AiRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

const perUser = (request: FastifyRequest): string => request.userId || request.ip;

export const aiRoutes: FastifyPluginAsync<AiRoutesOptions> = async (app, options) => {
  const service = createAiService({
    provider: createAiProvider(options.config.ai),
    repository: createAiRepository(options.prisma),
    aiConfig: options.config.ai,
  });
  // AI calls cost money: 30 requests/minute per authenticated user or IP.
  const limited = { rateLimit: { max: 30, timeWindow: '1 minute', keyGenerator: perUser } };

  app.post('/summary', { preHandler: [app.optionalAuthenticate], config: limited }, async (request) => {
    const input = parseWith(summaryBodySchema, request.body);
    return service.summary(request.userId, input);
  });

  app.post('/explain', { preHandler: [app.optionalAuthenticate], config: limited }, async (request) => {
    const input = parseWith(explainBodySchema, request.body);
    return service.explain(request.userId, input);
  });

  app.post('/chat', { preHandler: [app.authenticate], config: limited }, async (request) => {
    const input = parseWith(chatBodySchema, request.body);
    return service.chat(request.userId, input);
  });

  app.get('/conversations/:id', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = parseWith(conversationParamsSchema, request.params);
    return service.getConversation(request.userId, id);
  });

  app.post('/mindmap', { preHandler: [app.optionalAuthenticate], config: limited }, async (request) => {
    const input = parseWith(mindMapBodySchema, request.body);
    return service.mindMap(request.userId, input);
  });

  app.post('/quiz', { preHandler: [app.optionalAuthenticate], config: limited }, async (request) => {
    const input = parseWith(quizBodySchema, request.body);
    return service.quiz(request.userId, input);
  });

  app.post('/apply-today', { preHandler: [app.optionalAuthenticate], config: limited }, async (request) => {
    const input = parseWith(applyTodayBodySchema, request.body);
    return service.applyToday(request.userId, input);
  });

  app.post('/compare', { preHandler: [app.authenticate], config: limited }, async (request) => {
    const input = parseWith(compareBodySchema, request.body);
    return service.compare(request.userId, input);
  });

  app.get('/usage', { preHandler: [app.authenticate] }, async (request) => service.usage(request.userId));

  app.get('/providers/status', { preHandler: [app.authenticate] }, async (request) =>
    service.providersStatus(request.userId),
  );
};
