import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createTranscriptRepository } from './transcripts.repository.js';
import { createTranscriptService } from './transcripts.service.js';
import { transcriptParamsSchema, transcriptUploadSchema } from './transcripts.schemas.js';

export interface TranscriptRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const transcriptRoutes: FastifyPluginAsync<TranscriptRoutesOptions> = async (app, options) => {
  const service = createTranscriptService(createTranscriptRepository(options.prisma));
  app.addHook('preHandler', app.authenticate);

  app.post('/', async (request, reply) => {
    const input = parseWith(transcriptUploadSchema, request.body);
    const transcript = await service.upload(request.userId, input);
    return reply.status(201).send(transcript);
  });

  app.get('/:videoId', async (request) => {
    const { videoId } = parseWith(transcriptParamsSchema, request.params);
    return service.get(request.userId, videoId);
  });

  app.delete('/:videoId', async (request) => {
    const { videoId } = parseWith(transcriptParamsSchema, request.params);
    return service.remove(request.userId, videoId);
  });
};
