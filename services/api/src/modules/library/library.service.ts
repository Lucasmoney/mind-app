import type {
  Collection as CollectionRow,
  CollectionItem,
  MindMap as MindMapRow,
  MindMapNode,
  Note,
  Summary,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type {
  Collection as CoreCollection,
  MindMap as CoreMindMap,
  MindMapEdge,
  Note as CoreNote,
  Summary as CoreSummary,
} from '@mind/core';
import { badRequest, notFound } from '../../lib/errors.js';
import { requireOwned } from '../../lib/ownership.js';
import type { LibraryRepository } from './library.repository.js';

export function toCoreNote(note: Note): CoreNote {
  return {
    id: note.id,
    ...(note.videoId ? { videoId: note.videoId } : {}),
    title: note.title,
    body: note.body,
    tags: note.tags,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

export function toCoreCollection(collection: CollectionRow & { items: CollectionItem[] }): CoreCollection {
  return {
    id: collection.id,
    name: collection.name,
    ...(collection.description ? { description: collection.description } : {}),
    videoIds: collection.items.flatMap((item) => (item.videoId ? [item.videoId] : [])),
    conceptIds: collection.items.flatMap((item) => (item.conceptId ? [item.conceptId] : [])),
    createdAt: collection.createdAt.toISOString(),
  };
}

export function toCoreSummary(summary: Summary): CoreSummary {
  return {
    id: summary.id,
    videoId: summary.videoId,
    mode: summary.mode,
    content: summary.content as unknown as CoreSummary['content'],
    createdAt: summary.createdAt.toISOString(),
    provider: summary.provider,
    model: summary.model,
    basedOnTranscript: summary.basedOnTranscript,
    transcriptSource: summary.transcriptSource,
  };
}

export function toCoreMindMap(map: MindMapRow & { nodes: MindMapNode[] }): CoreMindMap {
  return {
    id: map.id,
    ...(map.videoId ? { videoId: map.videoId } : {}),
    title: map.title,
    nodes: map.nodes.map((node) => ({
      id: node.id,
      label: node.label,
      ...(node.note ? { note: node.note } : {}),
      ...(node.parentId ? { parentId: node.parentId } : {}),
      ...(node.x !== null ? { x: node.x } : {}),
      ...(node.y !== null ? { y: node.y } : {}),
    })),
    edges: (map.edges ?? []) as unknown as MindMapEdge[],
    createdAt: map.createdAt.toISOString(),
    updatedAt: map.updatedAt.toISOString(),
    source: map.source,
  };
}

export function createLibraryService(repository: LibraryRepository) {
  async function ensureVideo(videoId: string | undefined): Promise<void> {
    if (!videoId) return;
    const video = await repository.findVideo(videoId);
    if (!video) throw notFound('Vídeo');
  }

  /**
   * Node ids arrive from the client ("root", "n1"...) and would collide across
   * maps if used as primary keys. Remap everything to fresh UUIDs and carry
   * parentId/edges along.
   */
  function normalizeMindMap(
    nodes: { id?: string; label: string; note?: string; parentId?: string; x?: number; y?: number }[],
    edges: { id?: string; from: string; to: string; label?: string }[] = [],
  ) {
    const idMap = new Map<string, string>();
    nodes.forEach((node, index) => idMap.set(node.id ?? `__index-${index}`, randomUUID()));

    const mappedNodes = nodes.map((node, index) => ({
      id: idMap.get(node.id ?? `__index-${index}`)!,
      label: node.label,
      ...(node.note ? { note: node.note } : {}),
      ...(node.parentId && idMap.has(node.parentId) ? { parentId: idMap.get(node.parentId)! } : {}),
      ...(node.x !== undefined ? { x: node.x } : {}),
      ...(node.y !== undefined ? { y: node.y } : {}),
    }));

    const mappedEdges = edges.flatMap((edge) => {
      const from = idMap.get(edge.from);
      const to = idMap.get(edge.to);
      if (!from || !to) return [];
      return [{ id: randomUUID(), from, to, ...(edge.label ? { label: edge.label } : {}) }];
    });

    return { nodes: mappedNodes, edges: mappedEdges };
  }

  return {
    /* Saved ---------------------------------------------------------------- */
    async saveVideo(userId: string, input: { videoId: string; list: 'favorites' | 'watch_later' | 'history' }) {
      await ensureVideo(input.videoId);
      return repository.saveVideo(userId, input.videoId, input.list);
    },
    async unsaveVideo(userId: string, videoId: string, list: 'favorites' | 'watch_later' | 'history') {
      const result = await repository.unsaveVideo(userId, videoId, list);
      if (result.count === 0) throw notFound('Item salvo');
      return { removed: true };
    },
    async listSaved(userId: string, list: 'favorites' | 'watch_later' | 'history', paging: { limit: number; offset: number }) {
      const [items, total] = await Promise.all([
        repository.listSaved(userId, list, { take: paging.limit, skip: paging.offset }),
        repository.countSaved(userId, list),
      ]);
      return { items, total, nextOffset: paging.offset + items.length < total ? paging.offset + items.length : null };
    },

    /* Collections ----------------------------------------------------------- */
    async createCollection(userId: string, data: { name: string; description?: string }) {
      const row = await repository.createCollection(userId, data);
      return toCoreCollection(row);
    },
    async listCollections(userId: string) {
      const rows = await repository.listCollections(userId);
      return { items: rows.map(toCoreCollection), total: rows.length };
    },
    async getCollection(userId: string, id: string) {
      const row = requireOwned(await repository.findCollection(userId, id), userId, 'Coleção');
      return toCoreCollection(row);
    },
    async updateCollection(userId: string, id: string, data: { name?: string; description?: string | null }) {
      requireOwned(await repository.findCollection(userId, id), userId, 'Coleção');
      const row = await repository.updateCollection(id, data);
      return toCoreCollection(row);
    },
    async deleteCollection(userId: string, id: string) {
      requireOwned(await repository.findCollection(userId, id), userId, 'Coleção');
      await repository.deleteCollection(id);
      return { deleted: true };
    },
    async addCollectionItem(userId: string, id: string, input: { videoId?: string; conceptId?: string }) {
      const collection = requireOwned(await repository.findCollection(userId, id), userId, 'Coleção');
      if (input.videoId) await ensureVideo(input.videoId);
      if (input.conceptId) {
        const concept = await repository.findConcept(userId, input.conceptId);
        requireOwned(concept, userId, 'Conceito');
      }
      const item = await repository.addCollectionItem(id, {
        ...(input.videoId ? { videoId: input.videoId } : {}),
        ...(input.conceptId ? { conceptId: input.conceptId } : {}),
        position: collection.items.length,
      });
      return item;
    },
    async removeCollectionItem(userId: string, id: string, itemId: string) {
      requireOwned(await repository.findCollection(userId, id), userId, 'Coleção');
      const item = await repository.findCollectionItem(id, itemId);
      if (!item) throw notFound('Item da coleção');
      await repository.removeCollectionItem(itemId);
      return { deleted: true };
    },

    /* Notes ----------------------------------------------------------------- */
    async createNote(
      userId: string,
      data: { title: string; body: string; tags: string[]; videoId?: string },
    ) {
      await ensureVideo(data.videoId);
      return toCoreNote(await repository.createNote(userId, data));
    },
    async listNotes(userId: string, query: { videoId?: string; q?: string; limit: number; offset: number }) {
      const [rows, total] = await Promise.all([
        repository.listNotes(userId, { ...query, take: query.limit, skip: query.offset }),
        repository.countNotes(userId, query),
      ]);
      return { items: rows.map(toCoreNote), total, nextOffset: query.offset + rows.length < total ? query.offset + rows.length : null };
    },
    async getNote(userId: string, id: string) {
      return toCoreNote(requireOwned(await repository.findNote(userId, id), userId, 'Anotação'));
    },
    async updateNote(userId: string, id: string, data: { title?: string; body?: string; tags?: string[] }) {
      requireOwned(await repository.findNote(userId, id), userId, 'Anotação');
      return toCoreNote(await repository.updateNote(id, data));
    },
    async deleteNote(userId: string, id: string) {
      requireOwned(await repository.findNote(userId, id), userId, 'Anotação');
      await repository.deleteNote(id);
      return { deleted: true };
    },

    /* Summaries ------------------------------------------------------------- */
    async listSummaries(userId: string, query: { videoId?: string; limit: number; offset: number }) {
      const [rows, total] = await Promise.all([
        repository.listSummaries(userId, { ...query, take: query.limit, skip: query.offset }),
        repository.countSummaries(userId, query),
      ]);
      return { items: rows.map(toCoreSummary), total, nextOffset: query.offset + rows.length < total ? query.offset + rows.length : null };
    },
    async getSummary(userId: string, id: string) {
      return toCoreSummary(requireOwned(await repository.findSummary(userId, id), userId, 'Resumo'));
    },
    async deleteSummary(userId: string, id: string) {
      requireOwned(await repository.findSummary(userId, id), userId, 'Resumo');
      await repository.deleteSummary(id);
      return { deleted: true };
    },

    /* Mind maps ------------------------------------------------------------- */
    async createMindMap(
      userId: string,
      data: {
        title: string;
        videoId?: string;
        nodes: { id?: string; label: string; note?: string; parentId?: string; x?: number; y?: number }[];
        edges?: { id?: string; from: string; to: string; label?: string }[];
      },
    ) {
      await ensureVideo(data.videoId);
      const normalized = normalizeMindMap(data.nodes, data.edges ?? []);
      const row = await repository.createMindMap(userId, {
        title: data.title,
        ...(data.videoId ? { videoId: data.videoId } : {}),
        nodes: normalized.nodes,
        edges: normalized.edges,
      });
      return toCoreMindMap(row);
    },
    async listMindMaps(userId: string, paging: { limit: number; offset: number }) {
      const [rows, total] = await Promise.all([
        repository.listMindMaps(userId, { take: paging.limit, skip: paging.offset }),
        repository.countMindMaps(userId),
      ]);
      return { items: rows.map(toCoreMindMap), total, nextOffset: paging.offset + rows.length < total ? paging.offset + rows.length : null };
    },
    async getMindMap(userId: string, id: string) {
      return toCoreMindMap(requireOwned(await repository.findMindMap(userId, id), userId, 'Mapa mental'));
    },
    async updateMindMap(
      userId: string,
      id: string,
      data: {
        title?: string;
        nodes?: { id?: string; label: string; note?: string; parentId?: string; x?: number; y?: number }[];
        edges?: { id?: string; from: string; to: string; label?: string }[];
      },
    ) {
      requireOwned(await repository.findMindMap(userId, id), userId, 'Mapa mental');
      if (data.nodes) {
        const ids = new Set(data.nodes.map((node) => node.id).filter(Boolean));
        for (const node of data.nodes) {
          if (node.parentId && !ids.has(node.parentId)) {
            throw badRequest(`Nó ${node.label} aponta para um pai que não existe no mapa.`);
          }
        }
      }
      const normalized = data.nodes ? normalizeMindMap(data.nodes, data.edges ?? []) : null;
      const row = await repository.replaceMindMap(id, {
        ...(data.title ? { title: data.title } : {}),
        ...(normalized ? { nodes: normalized.nodes, edges: normalized.edges } : {}),
        ...(!normalized && data.edges !== undefined ? { edges: data.edges } : {}),
      });
      return toCoreMindMap(row);
    },
    async deleteMindMap(userId: string, id: string) {
      requireOwned(await repository.findMindMap(userId, id), userId, 'Mapa mental');
      await repository.deleteMindMap(id);
      return { deleted: true };
    },
  };
}

export type LibraryService = ReturnType<typeof createLibraryService>;
