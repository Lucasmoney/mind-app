import {
  KNOWLEDGE_DISCLAIMER,
  KNOWLEDGE_LEVEL_LABELS,
  KNOWLEDGE_THRESHOLDS,
  KNOWLEDGE_TREE,
  branchById,
  levelLabel,
} from '@mind/core';
import { badRequest, conflict } from '../../lib/errors.js';
import { requireOwned } from '../../lib/ownership.js';
import type { KnowledgeRepository } from './knowledge.repository.js';

export interface KnowledgeServiceDeps {
  repository: KnowledgeRepository;
  recordEvidence: (input: {
    userId: string;
    categoryId: string;
    kind: 'quiz' | 'note' | 'explanation' | 'concept' | 'project' | 'application';
    sourceId: string;
    label?: string;
  }) => Promise<void>;
}

export function createKnowledgeService(deps: KnowledgeServiceDeps) {
  const { repository } = deps;

  function ensureCategory(categoryId: string | undefined): void {
    if (categoryId && !branchById(categoryId)) {
      throw badRequest(`Categoria de conhecimento desconhecida: ${categoryId}.`);
    }
  }

  return {
    tree() {
      return { branches: KNOWLEDGE_TREE, labels: KNOWLEDGE_LEVEL_LABELS, disclaimer: KNOWLEDGE_DISCLAIMER };
    },

    async levels(userId: string) {
      const rows = await repository.listLevels(userId);
      const byCategory = new Map(rows.map((row) => [row.categoryId, row]));
      return {
        levels: KNOWLEDGE_TREE.map((branch) => {
          const row = byCategory.get(branch.id);
          const level = row?.level ?? 1;
          return {
            categoryId: branch.id,
            label: branch.label,
            level,
            levelLabel: levelLabel(level),
            evidencePoints: row?.evidencePoints ?? 0,
            updatedAt: row?.updatedAt.toISOString() ?? null,
          };
        }),
        labels: KNOWLEDGE_LEVEL_LABELS,
        thresholds: KNOWLEDGE_THRESHOLDS,
        disclaimer: KNOWLEDGE_DISCLAIMER,
      };
    },

    async createConcept(
      userId: string,
      input: {
        name: string;
        explanation: string;
        origin?: string;
        categoryId?: string;
        videoIds: string[];
        note?: string;
      },
    ) {
      ensureCategory(input.categoryId);
      const concept = await repository.createConcept(userId, input);
      if (input.categoryId) {
        await deps.recordEvidence({
          userId,
          categoryId: input.categoryId,
          kind: 'concept',
          sourceId: concept.id,
        });
      }
      return concept;
    },

    async listConcepts(userId: string, query: { categoryId?: string; q?: string; limit: number; offset: number }) {
      const [items, total] = await Promise.all([
        repository.listConcepts(userId, { ...query, take: query.limit, skip: query.offset }),
        repository.countConcepts(userId, query),
      ]);
      return { items, total, nextOffset: query.offset + items.length < total ? query.offset + items.length : null };
    },

    async getConcept(userId: string, id: string) {
      return requireOwned(await repository.findConcept(userId, id), userId, 'Conceito');
    },

    async updateConcept(userId: string, id: string, data: Record<string, unknown>) {
      requireOwned(await repository.findConcept(userId, id), userId, 'Conceito');
      if (typeof data.categoryId === 'string') ensureCategory(data.categoryId);
      return repository.updateConcept(id, data);
    },

    async deleteConcept(userId: string, id: string) {
      requireOwned(await repository.findConcept(userId, id), userId, 'Conceito');
      await repository.deleteConcept(id);
      return { deleted: true };
    },

    async createConnection(
      userId: string,
      input: {
        fromConceptId: string;
        toConceptId: string;
        relation: string;
        status: 'suggested' | 'accepted' | 'rejected';
        createdBy: 'user' | 'ai';
      },
    ) {
      const from = requireOwned(await repository.findConcept(userId, input.fromConceptId), userId, 'Conceito');
      const to = requireOwned(await repository.findConcept(userId, input.toConceptId), userId, 'Conceito');
      const existing = await repository.findConnectionByPair(userId, from.id, to.id);
      if (existing) throw conflict('connection_exists', 'Esses conceitos já estão conectados.');
      return repository.createConnection({ userId, ...input });
    },

    async listConnections(userId: string, query: { status?: string; limit: number; offset: number }) {
      const [items, total] = await Promise.all([
        repository.listConnections(userId, { ...query, take: query.limit, skip: query.offset }),
        repository.countConnections(userId, query),
      ]);
      return { items, total, nextOffset: query.offset + items.length < total ? query.offset + items.length : null };
    },

    async updateConnection(userId: string, id: string, data: { status?: 'suggested' | 'accepted' | 'rejected'; relation?: string }) {
      requireOwned(await repository.findConnection(userId, id), userId, 'Conexão');
      return repository.updateConnection(id, data);
    },

    async deleteConnection(userId: string, id: string) {
      requireOwned(await repository.findConnection(userId, id), userId, 'Conexão');
      await repository.deleteConnection(id);
      return { deleted: true };
    },

    async addEvidence(
      userId: string,
      input: { kind: 'project' | 'application' | 'explanation'; categoryId: string; label?: string; sourceId?: string },
    ) {
      ensureCategory(input.categoryId);
      await deps.recordEvidence({
        userId,
        categoryId: input.categoryId,
        kind: input.kind,
        sourceId: input.sourceId ?? repository.newSourceId(),
        ...(input.label ? { label: input.label } : {}),
      });
      return { recorded: true };
    },
  };
}

export type KnowledgeService = ReturnType<typeof createKnowledgeService>;
