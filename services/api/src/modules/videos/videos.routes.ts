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

  // Public discovery: official metadata is public. It is rate-limited by IP.
  app.get('/', { config: { rateLimit: { max: 40, timeWindow: '1 minute' } } }, async (request) => {
    const query = parseWith(listVideosQuerySchema, request.query);
    return service.list(query);
  });

  // Personal recommendations need an account and its preferences.
  app.get('/recommended', { preHandler: [app.authenticate] }, async (request) => {
    const query = parseWith(recommendedQuerySchema, request.query);
    return { items: await service.recommended(request.userId, query.limit) };
  });

  app.get('/:id', async (request) => {
    const { id } = parseWith(videoIdParamsSchema, request.params);
    return service.getById(id);
  });
};
