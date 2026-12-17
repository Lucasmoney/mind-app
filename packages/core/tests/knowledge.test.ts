import { describe, expect, it } from 'vitest';
import {
  KNOWLEDGE_DISCLAIMER,
  KNOWLEDGE_TREE,
  computeKnowledgeLevels,
  evidencePoints,
  levelForPoints,
  levelLabel,
  type LearningEvidence,
} from '../src/index';

const NOW = '2026-12-16T12:00:00.000Z';

function evidence(overrides: Partial<LearningEvidence> = {}): LearningEvidence {
  return {
    id: 'e1',
    categoryId: 'psychology',
    kind: 'quiz',
    sourceId: 'quiz-1',
    createdAt: NOW,
    ...overrides,
  };
}

describe('knowledge tree', () => {
  it('ships branches with unique ids and nodes', () => {
    const ids = KNOWLEDGE_TREE.map((branch) => branch.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const branch of KNOWLEDGE_TREE) {
      expect(branch.nodes.length).toBeGreaterThan(0);
    }
  });

  it('counts distinct evidence only', () => {
    const items = [evidence(), evidence({ id: 'e2' }), evidence({ id: 'e3', sourceId: 'quiz-2' })];
    expect(evidencePoints(items)).toBe(6);
  });

  it('maps evidence points to levels', () => {
    expect(levelForPoints(0)).toBe(1);
    expect(levelForPoints(8)).toBe(2);
    expect(levelForPoints(20)).toBe(3);
    expect(levelForPoints(160)).toBe(7);
    expect(levelForPoints(9999)).toBe(7);
  });

  it('computes a level per branch without mixing categories', () => {
    const levels = computeKnowledgeLevels(
      [
        evidence({ kind: 'project', sourceId: 'p1' }),
        evidence({ kind: 'application', sourceId: 'a1' }),
        evidence({ categoryId: 'philosophy', kind: 'quiz', sourceId: 'q1' }),
      ],
      NOW,
    );
    const psychology = levels.find((level) => level.categoryId === 'psychology');
    const philosophy = levels.find((level) => level.categoryId === 'philosophy');
    expect(psychology?.evidencePoints).toBe(10);
    expect(psychology?.level).toBe(2);
    expect(philosophy?.evidencePoints).toBe(3);
    expect(philosophy?.level).toBe(1);
  });

  it('labels levels and states the disclaimer', () => {
    expect(levelLabel(1)).toBe('Iniciante');
    expect(levelLabel(99)).toBe('Guardião');
    expect(KNOWLEDGE_DISCLAIMER).toMatch(/não são certificações profissionais/i);
  });
});
