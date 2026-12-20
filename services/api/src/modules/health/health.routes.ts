import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { createAiProvider } from '../../providers/ai/index.js';

export interface HealthRoutesOptions {
  prisma: PrismaClient;
  config?: AppConfig;
}

/** Liveness plus a real database round-trip: "ok" is never assumed. */
export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, options) => {
  const aiProvider = options.config ? createAiProvider(options.config.ai) : null;
  const integrations = options.config
    ? {
        youtubeSearch: Boolean(options.config.youtube.apiKey),
        googleOAuth: Boolean(options.config.googleOAuth?.clientId && options.config.googleOAuth?.clientSecret),
        aiProvider: aiProvider ? `${aiProvider.id} (${aiProvider.model})` : null,
      }
    : undefined;

  app.get('/health', async (_request, reply) => {
    const checkedAt = new Date().toISOString();
    try {
      await options.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        db: 'up',
        checkedAt,
        ...(integrations ? { integrations } : {}),
      };
    } catch {
      return reply.status(503).send({ status: 'degraded', db: 'down', checkedAt });
    }
  });
};
