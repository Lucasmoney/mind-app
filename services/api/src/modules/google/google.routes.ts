import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createGoogleOAuthClient, createYouTubeApiClient } from './google.client.js';
import { createGoogleRepository } from './google.repository.js';
import { googleCallbackQuerySchema, youtubeListQuerySchema } from './google.schemas.js';
import { createGoogleService } from './google.service.js';
import { createTokenCipher } from './token-cipher.js';

/**
 * Google/YouTube OAuth routes (mounted at /v1/google).
 *
 * - /status, /connect, /subscriptions, /playlists and DELETE / need a MIND
 *   access token; identity always comes from `request.userId`.
 * - /callback is public (Google's browser redirects there) but only acts on a
 *   state that exists in the database and belongs to a user.
 */

export interface GoogleRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
  /** Injectable for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
}

export const googleRoutes: FastifyPluginAsync<GoogleRoutesOptions> = async (app, options) => {
  const repository = createGoogleRepository(options.prisma);
  const oauth = createGoogleOAuthClient({
    config: options.config.googleOAuth,
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
  });
  const youtube = createYouTubeApiClient(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {});
  const service = createGoogleService({
    repository,
    oauth,
    youtube,
    cipher: createTokenCipher(options.config.googleOAuth.tokenEncryptionKey),
    config: options.config.googleOAuth,
  });

  // Tests exercise these routes in bulk; production keeps strict per-IP limits.
  const rateLimit = (max: number) => ({
    max: options.config.nodeEnv === 'test' ? 10_000 : max,
    timeWindow: '1 minute',
  });

  app.get('/status', { preHandler: [app.authenticate] }, async (request) => service.status(request.userId));

  app.get(
    '/connect',
    { preHandler: [app.authenticate], config: { rateLimit: rateLimit(20) } },
    async (request) => service.connect(request.userId),
  );

  app.get('/callback', { config: { rateLimit: rateLimit(30) } }, async (request, reply) => {
    const parsed = googleCallbackQuerySchema.safeParse(request.query);
    const query = parsed.success ? parsed.data : {};
    const result = await service.callback(query);
    if (result.redirectUrl) return reply.redirect(result.redirectUrl, 302);
    return reply.status(400).type('text/html; charset=utf-8').send(result.html ?? '');
  });

  app.get(
    '/subscriptions',
    { preHandler: [app.authenticate], config: { rateLimit: rateLimit(60) } },
    async (request) => {
      const query = parseWith(youtubeListQuerySchema, request.query);
      return service.subscriptions(request.userId, query);
    },
  );

  app.get(
    '/playlists',
    { preHandler: [app.authenticate], config: { rateLimit: rateLimit(60) } },
    async (request) => {
      const query = parseWith(youtubeListQuerySchema, request.query);
      return service.playlists(request.userId, query);
    },
  );

  app.delete('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    await service.disconnect(request.userId);
    return reply.status(204).send();
  });
};
