import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createProgressRepository } from './progress.repository.js';
import { createProgressService } from './progress.service.js';
import { historyQuerySchema, progressParamsSchema, upsertProgressSchema } from './progress.schemas.js';

export interface ProgressRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const progressRoutes: FastifyPluginAsync<ProgressRoutesOptions> = async (app, options) => {
  const service = createProgressService(createProgressRepository(options.prisma));

  app.addHook('preHandler', app.authenticate);

  app.put('/progress', async (request) => {
    const input = parseWith(upsertProgressSchema, request.body);
    return service.upsert(request.userId, input);
  });

  app.get('/progress/:videoId', async (request) => {
    const { videoId } = parseWith(progressParamsSchema, request.params);
    return { progress: await service.getByVideo(request.userId, videoId) };
  });

  app.get('/history', async (request) => {
    const query = parseWith(historyQuerySchema, request.query);
    return service.history(request.userId, query);
  });
};
