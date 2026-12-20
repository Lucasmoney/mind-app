import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createTranscriptRepository } from './transcripts.repository.js';
import { createTranscriptService } from './transcripts.service.js';
import {
  transcribeYoutubeBodySchema,
  transcriptParamsSchema,
  transcriptUploadSchema,
} from './transcripts.schemas.js';

export interface TranscriptRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

const perUser = (request: FastifyRequest): string => request.userId || request.ip;

export const transcriptRoutes: FastifyPluginAsync<TranscriptRoutesOptions> = async (app, options) => {
  const service = createTranscriptService(createTranscriptRepository(options.prisma), {
    aiConfig: options.config.ai,
  });

  app.post('/', { preHandler: [app.authenticate] }, async (request, reply) => {
    const input = parseWith(transcriptUploadSchema, request.body);
    const transcript = await service.upload(request.userId, input);
    return reply.status(201).send(transcript);
  });

  app.post(
    '/transcribe',
    {
      preHandler: [app.optionalAuthenticate],
      config: { rateLimit: { max: 12, timeWindow: '1 minute', keyGenerator: perUser } },
    },
    async (request) => {
      const input = parseWith(transcribeYoutubeBodySchema, request.body);
      return service.transcribeYoutube(request.userId, input);
    },
  );

  app.get('/:videoId', { preHandler: [app.authenticate] }, async (request) => {
    const { videoId } = parseWith(transcriptParamsSchema, request.params);
    return service.get(request.userId, videoId);
  });

  app.delete('/:videoId', { preHandler: [app.authenticate] }, async (request) => {
    const { videoId } = parseWith(transcriptParamsSchema, request.params);
    return service.remove(request.userId, videoId);
  });
};
