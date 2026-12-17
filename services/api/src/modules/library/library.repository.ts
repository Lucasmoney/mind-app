import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

export function createLibraryRepository(prisma: PrismaClient) {
  return {
    findVideo(id: string) {
      return prisma.video.findUnique({ where: { id } });
    },

    findConcept(userId: string, id: string) {
      return prisma.knowledgeConcept.findFirst({ where: { id, userId } });
    },

    /* Saved videos -------------------------------------------------------- */
    saveVideo(userId: string, videoId: string, list: 'favorites' | 'watch_later' | 'history') {
      return prisma.savedVideo.upsert({
        where: { userId_videoId_list: { userId, videoId, list } },
        create: { userId, videoId, list },
        update: {},
        include: { video: true },
      });
    },
    unsaveVideo(userId: string, videoId: string, list: 'favorites' | 'watch_later' | 'history') {
      return prisma.savedVideo.deleteMany({ where: { userId, videoId, list } });
    },
    listSaved(userId: string, list: 'favorites' | 'watch_later' | 'history', paging: { take: number; skip: number }) {
      return prisma.savedVideo.findMany({
        where: { userId, list },
        orderBy: { savedAt: 'desc' },
        take: paging.take,
        skip: paging.skip,
        include: { video: true },
      });
    },
    countSaved(userId: string, list: 'favorites' | 'watch_later' | 'history') {
      return prisma.savedVideo.count({ where: { userId, list } });
    },

    /* Collections ---------------------------------------------------------- */
    createCollection(userId: string, data: { name: string; description?: string }) {
      return prisma.collection.create({ data: { userId, ...data }, include: { items: true } });
    },
    listCollections(userId: string) {
      return prisma.collection.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { items: { orderBy: { position: 'asc' } } },
      });
    },
    findCollection(userId: string, id: string) {
      return prisma.collection.findFirst({
        where: { id, userId },
        include: { items: { orderBy: { position: 'asc' } } },
      });
    },
    updateCollection(id: string, data: { name?: string; description?: string | null }) {
      return prisma.collection.update({ where: { id }, data, include: { items: true } });
    },
    deleteCollection(id: string) {
      return prisma.collection.delete({ where: { id } });
    },
    addCollectionItem(collectionId: string, data: { videoId?: string; conceptId?: string; position: number }) {
      return prisma.collectionItem.create({ data: { collectionId, ...data } });
    },
    findCollectionItem(collectionId: string, itemId: string) {
      return prisma.collectionItem.findFirst({ where: { id: itemId, collectionId } });
    },
    removeCollectionItem(itemId: string) {
      return prisma.collectionItem.delete({ where: { id: itemId } });
    },

    /* Notes ----------------------------------------------------------------- */
    createNote(userId: string, data: { title: string; body: string; tags: string[]; videoId?: string }) {
      return prisma.note.create({ data: { userId, ...data } });
    },
    listNotes(userId: string, input: { videoId?: string; q?: string; take: number; skip: number }) {
      return prisma.note.findMany({
        where: {
          userId,
          ...(input.videoId ? { videoId: input.videoId } : {}),
          ...(input.q
            ? { OR: [{ title: { contains: input.q, mode: 'insensitive' } }, { body: { contains: input.q, mode: 'insensitive' } }] }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: input.take,
        skip: input.skip,
      });
    },
    countNotes(userId: string, input: { videoId?: string; q?: string }) {
      return prisma.note.count({
        where: {
          userId,
          ...(input.videoId ? { videoId: input.videoId } : {}),
          ...(input.q
            ? { OR: [{ title: { contains: input.q, mode: 'insensitive' } }, { body: { contains: input.q, mode: 'insensitive' } }] }
            : {}),
        },
      });
    },
    findNote(userId: string, id: string) {
      return prisma.note.findFirst({ where: { id, userId } });
    },
    updateNote(id: string, data: { title?: string; body?: string; tags?: string[] }) {
      return prisma.note.update({ where: { id }, data });
    },
    deleteNote(id: string) {
      return prisma.note.delete({ where: { id } });
    },

    /* Summaries ------------------------------------------------------------ */
    listSummaries(userId: string, input: { videoId?: string; take: number; skip: number }) {
      return prisma.summary.findMany({
        where: { userId, ...(input.videoId ? { videoId: input.videoId } : {}) },
        orderBy: { createdAt: 'desc' },
        take: input.take,
        skip: input.skip,
      });
    },
    countSummaries(userId: string, input: { videoId?: string }) {
      return prisma.summary.count({ where: { userId, ...(input.videoId ? { videoId: input.videoId } : {}) } });
    },
    findSummary(userId: string, id: string) {
      return prisma.summary.findFirst({ where: { id, userId } });
    },
    deleteSummary(id: string) {
      return prisma.summary.delete({ where: { id } });
    },

    /* Mind maps ------------------------------------------------------------ */
    createMindMap(
      userId: string,
      data: {
        title: string;
        videoId?: string;
        edges: unknown;
        nodes: { id: string; label: string; note?: string; parentId?: string; x?: number; y?: number }[];
      },
    ) {
      return prisma.mindMap.create({
        data: {
          userId,
          title: data.title,
          ...(data.videoId ? { videoId: data.videoId } : {}),
          source: 'user',
          edges: data.edges as object,
          nodes: {
            create: data.nodes.map((node, index) => ({
              id: node.id,
              label: node.label,
              ...(node.note ? { note: node.note } : {}),
              ...(node.parentId ? { parentId: node.parentId } : {}),
              ...(node.x !== undefined ? { x: node.x } : {}),
              ...(node.y !== undefined ? { y: node.y } : {}),
              position: index,
            })),
          },
        },
        include: { nodes: { orderBy: { position: 'asc' } } },
      });
    },
    listMindMaps(userId: string, paging: { take: number; skip: number }) {
      return prisma.mindMap.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { nodes: { orderBy: { position: 'asc' } } },
        take: paging.take,
        skip: paging.skip,
      });
    },
    countMindMaps(userId: string) {
      return prisma.mindMap.count({ where: { userId } });
    },
    findMindMap(userId: string, id: string) {
      return prisma.mindMap.findFirst({
        where: { id, userId },
        include: { nodes: { orderBy: { position: 'asc' } } },
      });
    },
    replaceMindMap(
      id: string,
      data: {
        title?: string;
        edges?: unknown;
        nodes?: { id: string; label: string; note?: string; parentId?: string; x?: number; y?: number }[];
      },
    ) {
      return prisma.$transaction(async (tx) => {
        if (data.nodes) {
          await tx.mindMapNode.deleteMany({ where: { mindMapId: id } });
          for (const [index, node] of data.nodes.entries()) {
            await tx.mindMapNode.create({
              data: {
                id: node.id,
                mindMapId: id,
                label: node.label,
                ...(node.note ? { note: node.note } : {}),
                ...(node.parentId ? { parentId: node.parentId } : {}),
                ...(node.x !== undefined ? { x: node.x } : {}),
                ...(node.y !== undefined ? { y: node.y } : {}),
                position: index,
              },
            });
          }
        }
        return tx.mindMap.update({
          where: { id },
          data: {
            ...(data.title ? { title: data.title } : {}),
            ...(data.edges !== undefined ? { edges: data.edges as object } : {}),
          },
          include: { nodes: { orderBy: { position: 'asc' } } },
        });
      });
    },
    deleteMindMap(id: string) {
      return prisma.mindMap.delete({ where: { id } });
    },
  };
}

export type LibraryRepository = ReturnType<typeof createLibraryRepository>;
