import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { recordEvidence } from './evidence.js';
import { createKnowledgeRepository } from './knowledge.repository.js';
import { createKnowledgeService } from './knowledge.service.js';
import {
  conceptCreateSchema,
  conceptQuerySchema,
  conceptUpdateSchema,
  connectionCreateSchema,
  connectionQuerySchema,
  connectionUpdateSchema,
  evidenceCreateSchema,
  idParamsSchema,
} from './knowledge.schemas.js';

export interface KnowledgeRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const knowledgeRoutes: FastifyPluginAsync<KnowledgeRoutesOptions> = async (app, options) => {
  const service = createKnowledgeService({
    repository: createKnowledgeRepository(options.prisma),
    recordEvidence: (input) => recordEvidence(options.prisma, input),
  });

  app.addHook('preHandler', app.authenticate);

  app.get('/tree', async () => service.tree());
  app.get('/levels', async (request) => service.levels(request.userId));

  app.get('/concepts', async (request) => {
    const query = parseWith(conceptQuerySchema, request.query);
    return service.listConcepts(request.userId, query);
  });

  app.post('/concepts', async (request, reply) => {
    const input = parseWith(conceptCreateSchema, request.body);
    const concept = await service.createConcept(request.userId, input);
    return reply.status(201).send(concept);
  });

  app.get('/concepts/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.getConcept(request.userId, id);
  });

  app.patch('/concepts/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(conceptUpdateSchema, request.body);
    return service.updateConcept(request.userId, id, input);
  });

  app.delete('/concepts/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteConcept(request.userId, id);
  });

  app.get('/connections', async (request) => {
    const query = parseWith(connectionQuerySchema, request.query);
    return service.listConnections(request.userId, query);
  });

  app.post('/connections', async (request, reply) => {
    const input = parseWith(connectionCreateSchema, request.body);
    const connection = await service.createConnection(request.userId, input);
    return reply.status(201).send(connection);
  });

  app.patch('/connections/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(connectionUpdateSchema, request.body);
    return service.updateConnection(request.userId, id, input);
  });

  app.delete('/connections/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteConnection(request.userId, id);
  });

  app.post('/evidence', async (request, reply) => {
    const input = parseWith(evidenceCreateSchema, request.body);
    const result = await service.addEvidence(request.userId, input);
    return reply.status(201).send(result);
  });
};
