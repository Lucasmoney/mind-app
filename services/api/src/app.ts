import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import type { PrismaClient } from '@prisma/client';
import { AppError } from './lib/errors.js';
import { loadConfig, type AppConfig } from './config.js';
import { createPrismaClient } from './prisma.js';
import { registerAuth } from './plugins/auth.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { meRoutes } from './modules/me/me.routes.js';
import { videoRoutes } from './modules/videos/videos.routes.js';
import { channelRoutes } from './modules/channels/channels.routes.js';
import { progressRoutes } from './modules/progress/progress.routes.js';
import { libraryRoutes } from './modules/library/library.routes.js';
import { knowledgeRoutes } from './modules/knowledge/knowledge.routes.js';
import { quizRoutes } from './modules/quiz/quiz.routes.js';
import { missionRoutes } from './modules/missions/missions.routes.js';
import { economyRoutes } from './modules/economy/economy.routes.js';
import { shopRoutes } from './modules/shop/shop.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { transcriptRoutes } from './modules/transcripts/transcripts.routes.js';
import { musicRoutes } from './modules/music/music.routes.js';
import { googleRoutes } from './modules/google/google.routes.js';
import { youtubeOAuthRoutes } from './modules/youtube-oauth/youtube-oauth.routes.js';

export interface BuildAppOptions {
  config?: AppConfig;
  prisma?: PrismaClient;
  logger?: boolean;
}

/**
 * Compose the application. Tests build their own instance against a test
 * database, which is why the Prisma client and the config are injectable.
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const config = options.config ?? loadConfig();
  const ownsPrisma = !options.prisma;
  const prisma = options.prisma ?? createPrismaClient(config.databaseUrl);

  const logger =
    options.logger !== undefined
      ? options.logger
      : config.nodeEnv === 'test'
        ? false
        : {
            level: config.nodeEnv === 'production' ? 'info' : 'debug',
            redact: ['req.headers.authorization', 'req.headers.cookie'],
          };

  const app = Fastify({
    logger,
    trustProxy: true,
    bodyLimit: 2 * 1024 * 1024,
  });

  if (config.corsOrigin === '*') {
    await app.register(cors, { origin: true });
  } else {
    await app.register(cors, { origin: config.corsOrigin.split(',').map((origin) => origin.trim()) });
  }

  // Rate limiting is opt-in per route (auth and AI), not global.
  await app.register(rateLimit, { global: false });

  await registerAuth(app, config);

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      });
    }
    // Fastify's own validation / rate-limit errors arrive without our class.
    const fastifyError = error as { validation?: unknown; statusCode?: number; message?: string };
    if (fastifyError.validation) {
      return reply.status(400).send({
        error: {
          code: 'validation_error',
          message: fastifyError.message ?? 'Dados inválidos.',
          details: { issues: fastifyError.validation },
        },
      });
    }
    if (fastifyError.statusCode === 429) {
      return reply.status(429).send({
        error: { code: 'rate_limited', message: 'Muitas requisições. Tente novamente em instantes.' },
      });
    }
    request.log.error({ err: error }, 'unhandled_error');
    return reply.status(500).send({ error: { code: 'internal_error', message: 'Erro interno do servidor.' } });
  });

  app.setNotFoundHandler((_request, reply) => {
    void reply.status(404).send({ error: { code: 'not_found', message: 'Rota não encontrada.' } });
  });

  await app.register(healthRoutes, { prisma, config });
  await app.register(authRoutes, { prefix: '/v1/auth', prisma, config });
  await app.register(meRoutes, { prefix: '/v1/me', prisma, config });
  await app.register(videoRoutes, { prefix: '/v1/videos', prisma, config });
  await app.register(channelRoutes, { prefix: '/v1/channels', prisma, config });
  await app.register(progressRoutes, { prefix: '/v1', prisma, config });
  await app.register(libraryRoutes, { prefix: '/v1/library', prisma, config });
  await app.register(knowledgeRoutes, { prefix: '/v1/knowledge', prisma, config });
  await app.register(quizRoutes, { prefix: '/v1/quiz', prisma, config });
  await app.register(missionRoutes, { prefix: '/v1/missions', prisma, config });
  await app.register(economyRoutes, { prefix: '/v1/economy', prisma, config });
  await app.register(shopRoutes, { prefix: '/v1/shop', prisma, config });
  await app.register(aiRoutes, { prefix: '/v1/ai', prisma, config });
  await app.register(transcriptRoutes, { prefix: '/v1/transcripts', prisma, config });
  await app.register(musicRoutes, { prefix: '/v1/music', prisma, config });
  await app.register(googleRoutes, { prefix: '/v1/google', prisma, config });
  await app.register(youtubeOAuthRoutes, { prefix: '/v1/integrations/youtube', prisma, config });

  app.addHook('onClose', async () => {
    if (ownsPrisma) await prisma.$disconnect();
  });

  return app;
}
