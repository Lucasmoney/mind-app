import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createEconomyRepository } from './economy.repository.js';
import { createEconomyService } from './economy.service.js';
import { ledgerQuerySchema, purchaseSchema, redeemSchema, rewardSchema } from './economy.schemas.js';

export interface EconomyRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

const perUser = (request: { userId: string; ip: string }): string => request.userId || request.ip;

export const economyRoutes: FastifyPluginAsync<EconomyRoutesOptions> = async (app, options) => {
  const service = createEconomyService({ repository: createEconomyRepository(options.prisma) });
  app.addHook('preHandler', app.authenticate);

  app.get('/balance', async (request) => service.balance(request.userId));

  app.get('/ledger', async (request) => {
    const query = parseWith(ledgerQuerySchema, request.query);
    return service.ledger(request.userId, query);
  });

  app.post(
    '/reward',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute', keyGenerator: perUser } } },
    async (request) => {
      const input = parseWith(rewardSchema, request.body);
      return service.reward(request.userId, input);
    },
  );

  app.post('/purchase', async (request) => {
    const input = parseWith(purchaseSchema, request.body);
    return service.purchase(request.userId, input);
  });

  app.post('/redeem', async (request) => {
    const input = parseWith(redeemSchema, request.body);
    return service.redeem(request.userId, input);
  });
};
