import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

export function createKnowledgeRepository(prisma: PrismaClient) {
  return {
    createConcept(
      userId: string,
      data: {
        name: string;
        explanation: string;
        origin?: string;
        categoryId?: string;
        videoIds: string[];
        note?: string;
      },
    ) {
      return prisma.knowledgeConcept.create({ data: { userId, ...data } });
    },
    listConcepts(userId: string, input: { categoryId?: string; q?: string; take: number; skip: number }) {
      const where = {
        userId,
        ...(input.categoryId ? { categoryId: input.categoryId } : {}),
        ...(input.q
          ? {
              OR: [
                { name: { contains: input.q, mode: 'insensitive' as const } },
                { explanation: { contains: input.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      };
      return prisma.knowledgeConcept.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: input.take,
        skip: input.skip,
      });
    },
    countConcepts(userId: string, input: { categoryId?: string; q?: string }) {
      return prisma.knowledgeConcept.count({
        where: {
          userId,
          ...(input.categoryId ? { categoryId: input.categoryId } : {}),
          ...(input.q
            ? {
                OR: [
                  { name: { contains: input.q, mode: 'insensitive' as const } },
                  { explanation: { contains: input.q, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        },
      });
    },
    findConcept(userId: string, id: string) {
      return prisma.knowledgeConcept.findFirst({ where: { id, userId } });
    },
    updateConcept(id: string, data: Record<string, unknown>) {
      return prisma.knowledgeConcept.update({ where: { id }, data });
    },
    deleteConcept(id: string) {
      return prisma.knowledgeConcept.delete({ where: { id } });
    },

    createConnection(data: {
      userId: string;
      fromConceptId: string;
      toConceptId: string;
      relation: string;
      status: 'suggested' | 'accepted' | 'rejected';
      createdBy: 'user' | 'ai';
    }) {
      return prisma.knowledgeConnection.create({ data });
    },
    findConnection(userId: string, id: string) {
      return prisma.knowledgeConnection.findFirst({ where: { id, userId } });
    },
    findConnectionByPair(userId: string, fromConceptId: string, toConceptId: string) {
      return prisma.knowledgeConnection.findFirst({ where: { userId, fromConceptId, toConceptId } });
    },
    listConnections(userId: string, input: { status?: string; take: number; skip: number }) {
      return prisma.knowledgeConnection.findMany({
        where: { userId, ...(input.status ? { status: input.status as 'suggested' } : {}) },
        orderBy: { createdAt: 'desc' },
        take: input.take,
        skip: input.skip,
      });
    },
    countConnections(userId: string, input: { status?: string }) {
      return prisma.knowledgeConnection.count({
        where: { userId, ...(input.status ? { status: input.status as 'suggested' } : {}) },
      });
    },
    updateConnection(id: string, data: { status?: 'suggested' | 'accepted' | 'rejected'; relation?: string }) {
      return prisma.knowledgeConnection.update({ where: { id }, data });
    },
    deleteConnection(id: string) {
      return prisma.knowledgeConnection.delete({ where: { id } });
    },

    createEvidence(data: {
      userId: string;
      categoryId: string;
      kind: 'quiz' | 'note' | 'explanation' | 'concept' | 'project' | 'application';
      sourceId: string;
      label?: string;
    }) {
      return prisma.learningEvidence.create({ data });
    },
    listEvidence(userId: string) {
      return prisma.learningEvidence.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    },
    upsertLevel(userId: string, data: { categoryId: string; level: number; evidencePoints: number }) {
      return prisma.knowledgeLevel.upsert({
        where: { userId_categoryId: { userId, categoryId: data.categoryId } },
        create: { userId, ...data },
        update: { level: data.level, evidencePoints: data.evidencePoints },
      });
    },
    listLevels(userId: string) {
      return prisma.knowledgeLevel.findMany({ where: { userId } });
    },
    newSourceId(): string {
      return randomUUID();
    },
  };
}

export type KnowledgeRepository = ReturnType<typeof createKnowledgeRepository>;
