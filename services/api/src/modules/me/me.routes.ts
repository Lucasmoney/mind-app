import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createMeRepository } from './me.repository.js';
import { createMeService } from './me.service.js';
import { preferencesSchema, updateMeSchema } from './me.schemas.js';

export interface MeRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const meRoutes: FastifyPluginAsync<MeRoutesOptions> = async (app, options) => {
  const service = createMeService(createMeRepository(options.prisma));

  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request) => service.getMe(request.userId));

  app.patch('/', async (request) => {
    const input = parseWith(updateMeSchema, request.body);
    return service.updateMe(request.userId, input);
  });

  app.get('/preferences', async (request) => service.getPreferences(request.userId));

  app.put('/preferences', async (request) => {
    const input = parseWith(preferencesSchema, request.body);
    return service.updatePreferences(request.userId, input);
  });

  app.get('/export', async (request, reply) => {
    const data = await service.exportData(request.userId);
    reply.header('content-disposition', `attachment; filename="mind-export-${Date.now()}.json"`);
    return data;
  });

  app.delete('/', async (request, reply) => {
    await service.deleteAccount(request.userId);
    return reply.status(204).send();
  });
};
