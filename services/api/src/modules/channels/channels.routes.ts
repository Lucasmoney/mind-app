import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createYoutubeProvider } from '../../providers/youtube.js';
import { createChannelRepository } from './channels.repository.js';
import { createChannelService } from './channels.service.js';
import { channelIdParamsSchema, searchChannelsQuerySchema } from './channels.schemas.js';

export interface ChannelRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const channelRoutes: FastifyPluginAsync<ChannelRoutesOptions> = async (app, options) => {
  const service = createChannelService({
    repository: createChannelRepository(options.prisma),
    youtube: createYoutubeProvider({ apiKey: options.config.youtube.apiKey }),
  });

  app.get('/', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request) => {
    const query = parseWith(searchChannelsQuerySchema, request.query);
    return service.search(query.q, query.limit);
  });

  app.get('/:id', async (request) => {
    const { id } = parseWith(channelIdParamsSchema, request.params);
    return service.getById(id);
  });
};
