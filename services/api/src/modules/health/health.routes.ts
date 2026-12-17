import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';

export interface HealthRoutesOptions {
  prisma: PrismaClient;
}

/** Liveness plus a real database round-trip: "ok" is never assumed. */
export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, options) => {
  app.get('/health', async (_request, reply) => {
    const checkedAt = new Date().toISOString();
    try {
      await options.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'up', checkedAt };
    } catch {
      return reply.status(503).send({ status: 'degraded', db: 'down', checkedAt });
    }
  });
};
