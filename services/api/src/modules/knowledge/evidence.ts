import type { PrismaClient } from '@prisma/client';
import { computeKnowledgeLevels, type LearningEvidence } from '@mind/core';

/**
 * Evidence is the only thing that raises a knowledge level: watch time never
 * does. Each (kind, source) counts once, so repeating the same action cannot
 * farm levels.
 */

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
}

export async function recomputeKnowledgeLevels(prisma: PrismaClient, userId: string): Promise<void> {
  const rows = await prisma.learningEvidence.findMany({ where: { userId } });
  const evidence: LearningEvidence[] = rows.map((row) => ({
    id: row.id,
    categoryId: row.categoryId,
    kind: row.kind,
    sourceId: row.sourceId,
    createdAt: row.createdAt.toISOString(),
  }));
  const levels = computeKnowledgeLevels(evidence, new Date().toISOString());
  await prisma.$transaction(
    levels.map((level) =>
      prisma.knowledgeLevel.upsert({
        where: { userId_categoryId: { userId, categoryId: level.categoryId } },
        create: { userId, categoryId: level.categoryId, level: level.level, evidencePoints: level.evidencePoints },
        update: { level: level.level, evidencePoints: level.evidencePoints },
      }),
    ),
  );
}

export async function recordEvidence(
  prisma: PrismaClient,
  input: {
    userId: string;
    categoryId: string;
    kind: 'quiz' | 'note' | 'explanation' | 'concept' | 'project' | 'application';
    sourceId: string;
    label?: string;
  },
): Promise<void> {
  try {
    await prisma.learningEvidence.create({ data: input });
  } catch (error) {
    if (isUniqueViolation(error)) return; // same evidence counted once
    throw error;
  }
  await recomputeKnowledgeLevels(prisma, input.userId);
}
