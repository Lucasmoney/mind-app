import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../../config.js';
import { parseWith } from '../../lib/http.js';
import { createMusicRepository } from './music.repository.js';
import { createMusicService } from './music.service.js';
import {
  idParamsSchema,
  itemParamsSchema,
  musicReferenceCreateSchema,
  playlistCreateSchema,
  playlistItemCreateSchema,
  playlistUpdateSchema,
  trackQuerySchema,
} from './music.schemas.js';

export interface MusicRoutesOptions {
  prisma: PrismaClient;
  config: AppConfig;
}

export const musicRoutes: FastifyPluginAsync<MusicRoutesOptions> = async (app, options) => {
  const service = createMusicService(createMusicRepository(options.prisma));
  app.addHook('preHandler', app.authenticate);

  app.get('/tracks', async (request) => {
    const query = parseWith(trackQuerySchema, request.query);
    return service.tracks(query);
  });

  app.get('/tracks/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.track(id);
  });

  app.get('/playlists', async (request) => service.playlists(request.userId));

  app.post('/playlists', async (request, reply) => {
    const input = parseWith(playlistCreateSchema, request.body);
    const playlist = await service.createPlaylist(request.userId, input);
    return reply.status(201).send(playlist);
  });

  app.patch('/playlists/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(playlistUpdateSchema, request.body);
    return service.updatePlaylist(request.userId, id, input);
  });

  app.delete('/playlists/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deletePlaylist(request.userId, id);
  });

  app.post('/playlists/:id/items', async (request, reply) => {
    const { id } = parseWith(idParamsSchema, request.params);
    const input = parseWith(playlistItemCreateSchema, request.body);
    const item = await service.addTrack(request.userId, id, input.trackId);
    return reply.status(201).send(item);
  });

  app.delete('/playlists/:id/items/:itemId', async (request) => {
    const { id, itemId } = parseWith(itemParamsSchema, request.params);
    return service.removeTrack(request.userId, id, itemId);
  });

  app.get('/references', async (request) => service.listReferences(request.userId));

  app.post('/references', async (request, reply) => {
    const input = parseWith(musicReferenceCreateSchema, request.body);
    const created = await service.saveReference(request.userId, input);
    return reply.status(201).send(created);
  });

  app.delete('/references/:id', async (request) => {
    const { id } = parseWith(idParamsSchema, request.params);
    return service.deleteReference(request.userId, id);
  });
};
