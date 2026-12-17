import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createShopRepository } from './shop.repository.js';
import { createShopService } from './shop.service.js';
import {
  equipSchema,
  idParamsSchema,
  inventoryQuerySchema,
  personalRewardCreateSchema,
  personalRewardUpdateSchema,
  shopQuerySchema,
} from './shop.schemas.js';

export interface ShopRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const shopRoutes: FastifyPluginAsync<ShopRoutesOptions> = async (app, options) => {
  const service = createShopService(createShopRepository(options.prisma));
  app.addHook('preHandler', app.authenticate);

  app.get('/items', async (request) => {
    const query = parseWith(shopQuerySchema, request.query);
    return service.catalog(request.userId, query.kind);
  });

  app.get('/inventory', async (request) => {
    const query = parseWith(inventoryQuerySchema, request.query);
    return service.inventory(request.userId, query.kind);
  });

  app.patch('/inventory/:id/equip', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(equipSchema, request.body);
    return service.equip(request.userId, id, input.equipped);
  });

  app.get('/rewards', async (request) => ({ items: await service.listPersonalRewards(request.userId) }));

  app.post('/rewards', async (request, reply) => {
    const input = parseWith(personalRewardCreateSchema, request.body);
    const reward = await service.createPersonalReward(request.userId, input);
    return reply.status(201).send(reward);
  });

  app.patch('/rewards/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(personalRewardUpdateSchema, request.body);
    return service.updatePersonalReward(request.userId, id, input);
  });

  app.delete('/rewards/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deletePersonalReward(request.userId, id);
  });

  app.get('/redemptions', async (request) => service.redemptions(request.userId));
};
