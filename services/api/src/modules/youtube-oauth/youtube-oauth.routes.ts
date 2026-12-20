import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createGoogleOAuthClient, createYouTubeApiClient } from '../google/google.client.js';
import { createTokenCipher } from '../google/token-cipher.js';
import { createYoutubeOAuthRepository } from './youtube-oauth.repository.js';
import {
  youtubeAuthUrlQuerySchema,
  youtubeCaptionsBodySchema,
  youtubeCaptionsParamsSchema,
  youtubeExchangeBodySchema,
  youtubeOAuthListQuerySchema,
} from './youtube-oauth.schemas.js';
import { createYoutubeOAuthService } from './youtube-oauth.service.js';

export interface YoutubeOAuthRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
  fetchImpl?: typeof fetch;
}

export const youtubeOAuthRoutes: FastifyPluginAsync<YoutubeOAuthRoutesOptions> = async (app, options) => {
  const service = createYoutubeOAuthService({
    repository: createYoutubeOAuthRepository(options.prisma),
    oauth: createGoogleOAuthClient({
      config: options.config.googleOAuth,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    }),
    youtube: createYouTubeApiClient(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    cipher: createTokenCipher(options.config.googleOAuth.tokenEncryptionKey),
    config: options.config.googleOAuth,
  });

  const rateLimit = (max: number) => ({
    max: options.config.nodeEnv === 'test' ? 10_000 : max,
    timeWindow: '1 minute',
  });

  app.addHook('preHandler', app.authenticate);

  app.get('/status', async (request) => service.status(request.userId));

  app.get('/auth-url', { config: { rateLimit: rateLimit(20) } }, async (request) => {
    const query = parseWith(youtubeAuthUrlQuerySchema, request.query);
    return service.authUrl(request.userId, query);
  });

  app.post('/exchange', { config: { rateLimit: rateLimit(20) } }, async (request) => {
    const body = parseWith(youtubeExchangeBodySchema, request.body);
    return service.exchange(request.userId, body);
  });

  app.delete('/disconnect', async (request) => service.disconnect(request.userId));

  app.get('/subscriptions', { config: { rateLimit: rateLimit(60) } }, async (request) => {
    const query = parseWith(youtubeOAuthListQuerySchema, request.query);
    return service.subscriptions(request.userId, query);
  });

  app.get('/playlists', { config: { rateLimit: rateLimit(60) } }, async (request) => {
    const query = parseWith(youtubeOAuthListQuerySchema, request.query);
    return service.playlists(request.userId, query);
  });

  app.post('/captions/:videoId', { config: { rateLimit: rateLimit(30) } }, async (request) => {
    const params = parseWith(youtubeCaptionsParamsSchema, request.params);
    const body = parseWith(youtubeCaptionsBodySchema, request.body);
    return service.captions(request.userId, {
      videoId: params.videoId,
      ...(body?.language ? { language: body.language } : {}),
    });
  });
};
