import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createYoutubeProvider } from '../../providers/youtube.js';
import { createVideoRepository } from './videos.repository.js';
import { createVideoService } from './videos.service.js';
import {
  channelVideosParamsSchema,
  channelVideosQuerySchema,
  exploreQuerySchema,
  listVideosQuerySchema,
  recommendedQuerySchema,
  videoIdParamsSchema,
} from './videos.schemas.js';

export interface VideoRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const videoRoutes: FastifyPluginAsync<VideoRoutesOptions> = async (app, options) => {
  const service = createVideoService({
    repository: createVideoRepository(options.prisma),
    youtube: createYoutubeProvider({ apiKey: options.config.youtube.apiKey }),
  });

  // Public discovery: official metadata is public (with optional auth for personalization).
  app.get(
    '/',
    { preHandler: [app.optionalAuthenticate], config: { rateLimit: { max: 40, timeWindow: '1 minute' } } },
    async (request) => {
      const query = parseWith(listVideosQuerySchema, request.query);
      return service.list(query, request.userId || undefined);
    },
  );

  // Bounded curated discovery (no infinite feed).
  app.get(
    '/explore',
    { preHandler: [app.optionalAuthenticate], config: { rateLimit: { max: 40, timeWindow: '1 minute' } } },
    async (request) => {
      const query = parseWith(exploreQuerySchema, request.query);
      return service.explore(request.userId || undefined, query);
    },
  );

  // Channel details + channel videos.
  app.get(
    '/channels/:channelId',
    { preHandler: [app.optionalAuthenticate], config: { rateLimit: { max: 40, timeWindow: '1 minute' } } },
    async (request) => {
      const { channelId } = parseWith(channelVideosParamsSchema, request.params);
      const query = parseWith(channelVideosQuerySchema, request.query);
      return service.channelVideos(channelId, query, request.userId || undefined);
    },
  );

  // Personal recommendations need an account and its preferences.
  app.get('/recommended', { preHandler: [app.authenticate] }, async (request) => {
    const query = parseWith(recommendedQuerySchema, request.query);
    return { items: await service.recommended(request.userId, query.limit) };
  });

  app.get('/:id', { preHandler: [app.optionalAuthenticate] }, async (request) => {
    const { id } = parseWith(videoIdParamsSchema, request.params);
    return service.getById(id);
  });
};
