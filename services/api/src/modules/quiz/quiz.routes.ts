import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { recordEvidence } from '../knowledge/evidence.js';
import { createQuizRepository } from './quiz.repository.js';
import { createQuizService } from './quiz.service.js';
import { attemptCreateSchema, idParamsSchema, quizCreateSchema, quizQuerySchema } from './quiz.schemas.js';

export interface QuizRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const quizRoutes: FastifyPluginAsync<QuizRoutesOptions> = async (app, options) => {
  const service = createQuizService({
    repository: createQuizRepository(options.prisma),
    recordEvidence: (input) => recordEvidence(options.prisma, input),
  });
  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request) => {
    const query = parseWith(quizQuerySchema, request.query);
    return service.listQuizzes(request.userId, query);
  });

  app.post('/', async (request, reply) => {
    const input = parseWith(quizCreateSchema, request.body);
    const quiz = await service.createQuiz(request.userId, input);
    return reply.status(201).send(quiz);
  });

  app.get('/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.getQuiz(request.userId, id);
  });

  app.delete('/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteQuiz(request.userId, id);
  });

  app.post('/:id/attempt', async (request, reply) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(attemptCreateSchema, request.body);
    const result = await service.attempt(request.userId, id, input.answers);
    return reply.status(201).send(result);
  });

  app.get('/:id/attempts', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.listAttempts(request.userId, id);
  });
};
