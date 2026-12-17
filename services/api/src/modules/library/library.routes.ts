import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createLibraryRepository } from './library.repository.js';
import { createLibraryService } from './library.service.js';
import {
  collectionCreateSchema,
  collectionItemSchema,
  collectionUpdateSchema,
  idParamsSchema,
  itemParamsSchema,
  mindMapCreateSchema,
  mindMapUpdateSchema,
  noteCreateSchema,
  noteQuerySchema,
  noteUpdateSchema,
  pagingQuerySchema,
  saveVideoSchema,
  savedQuerySchema,
  summaryQuerySchema,
  unsaveQuerySchema,
  videoIdParamsSchema,
} from './library.schemas.js';

export interface LibraryRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const libraryRoutes: FastifyPluginAsync<LibraryRoutesOptions> = async (app, options) => {
  const service = createLibraryService(createLibraryRepository(options.prisma));
  app.addHook('preHandler', app.authenticate);

  /* Saved ------------------------------------------------------------------ */
  app.get('/saved', async (request) => {
    const query = parseWith(savedQuerySchema, request.query);
    return service.listSaved(request.userId, query.list, query);
  });

  app.post('/saved', async (request, reply) => {
    const input = parseWith(saveVideoSchema, request.body);
    const saved = await service.saveVideo(request.userId, input);
    return reply.status(201).send(saved);
  });

  app.delete('/saved/:videoId', async (request) => {
    const { videoId } = parseWith(videoIdParamsSchema, request.params);
    const query = parseWith(unsaveQuerySchema, request.query);
    return service.unsaveVideo(request.userId, videoId, query.list);
  });

  /* Collections ------------------------------------------------------------ */
  app.get('/collections', async (request) => service.listCollections(request.userId));

  app.post('/collections', async (request, reply) => {
    const input = parseWith(collectionCreateSchema, request.body);
    const collection = await service.createCollection(request.userId, input);
    return reply.status(201).send(collection);
  });

  app.get('/collections/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.getCollection(request.userId, id);
  });

  app.patch('/collections/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(collectionUpdateSchema, request.body);
    return service.updateCollection(request.userId, id, input);
  });

  app.delete('/collections/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteCollection(request.userId, id);
  });

  app.post('/collections/:id/items', async (request, reply) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(collectionItemSchema, request.body);
    const item = await service.addCollectionItem(request.userId, id, input);
    return reply.status(201).send(item);
  });

  app.delete('/collections/:id/items/:itemId', async (request) => {
    const { id, itemId } = parseWith(itemParamsSchema, request.params);
    return service.removeCollectionItem(request.userId, id, itemId);
  });

  /* Notes ------------------------------------------------------------------ */
  app.get('/notes', async (request) => {
    const query = parseWith(noteQuerySchema, request.query);
    return service.listNotes(request.userId, query);
  });

  app.post('/notes', async (request, reply) => {
    const input = parseWith(noteCreateSchema, request.body);
    const note = await service.createNote(request.userId, input);
    return reply.status(201).send(note);
  });

  app.get('/notes/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.getNote(request.userId, id);
  });

  app.patch('/notes/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(noteUpdateSchema, request.body);
    return service.updateNote(request.userId, id, input);
  });

  app.delete('/notes/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteNote(request.userId, id);
  });

  /* Summaries -------------------------------------------------------------- */
  app.get('/summaries', async (request) => {
    const query = parseWith(summaryQuerySchema, request.query);
    return service.listSummaries(request.userId, query);
  });

  app.get('/summaries/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.getSummary(request.userId, id);
  });

  app.delete('/summaries/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteSummary(request.userId, id);
  });

  /* Mind maps -------------------------------------------------------------- */
  app.get('/mindmaps', async (request) => {
    const query = parseWith(pagingQuerySchema, request.query);
    return service.listMindMaps(request.userId, query);
  });

  app.post('/mindmaps', async (request, reply) => {
    const input = parseWith(mindMapCreateSchema, request.body);
    const map = await service.createMindMap(request.userId, input);
    return reply.status(201).send(map);
  });

  app.get('/mindmaps/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.getMindMap(request.userId, id);
  });

  app.patch('/mindmaps/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(mindMapUpdateSchema, request.body);
    return service.updateMindMap(request.userId, id, input);
  });

  app.delete('/mindmaps/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteMindMap(request.userId, id);
  });
};
