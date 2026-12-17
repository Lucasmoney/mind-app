import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { missionEventsForAction, verifyAction } from '../economy/action-evidence.js';
import { createMissionRepository } from './missions.repository.js';
import { createMissionService } from './missions.service.js';
import {
  advanceMissionSchema,
  generateMissionsSchema,
  listMissionsQuerySchema,
  missionIdParamsSchema,
} from './missions.schemas.js';

export interface MissionRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const missionRoutes: FastifyPluginAsync<MissionRoutesOptions> = async (app, options) => {
  const service = createMissionService({
    repository: createMissionRepository(options.prisma),
    db: options.prisma,
  });

  app.addHook('preHandler', app.authenticate);

  app.get('/', async (request) => {
    const query = parseWith(listMissionsQuerySchema, request.query);
    return service.list(request.userId, query.kind);
  });

  app.post('/generate', async (request, reply) => {
    const input = parseWith(generateMissionsSchema, request.body);
    const missions = await service.generate(request.userId, input.kind);
    return reply.status(201).send({ items: missions });
  });

  app.post('/advance', async (request) => {
    const input = parseWith(advanceMissionSchema, request.body);
    const context = await verifyAction(options.prisma, request.userId, input.activity, input.contentId);
    return service.advance(request.userId, missionEventsForAction(context));
  });

  app.post('/:id/claim', async (request) => {
    const { id } = parseWith(missionIdParamsSchema, request.params);
    return service.claim(request.userId, id);
  });
};
