import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createYoutubeProvider } from '../../providers/youtube.js';
import { createVideoRepository } from './videos.repository.js';
import { createVideoService } from './videos.service.js';
import { listVideosQuerySchema, recommendedQuerySchema, videoIdParamsSchema } from './videos.schemas.js';

export interface VideoRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const videoRoutes: FastifyPluginAsync<VideoRoutesOptions> = async (app, options) => {
  const service = createVideoService({
    repository: createVideoRepository(options.prisma),
    youtube: createYoutubeProvider({ apiKey: options.config.youtube.apiKey }),
  });

  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request) => {
    const query = parseWith(listVideosQuerySchema, request.query);
    return service.list(query);
  });

  app.get('/recommended', async (request) => {
    const query = parseWith(recommendedQuerySchema, request.query);
    return { items: await service.recommended(request.userId, query.limit) };
  });

  app.get('/:id', async (request) => {
    const { id } = parseWith(videoIdParamsSchema, request.params);
    return service.getById(id);
  });
};
