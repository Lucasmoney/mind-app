import { describe, expect, it } from 'vitest';
import {
  advanceMission,
  generateDailyMissions,
  generateWeeklyMissions,
  missionProgress,
  missionState,
  type Mission,
} from '../src/index';

const NOW = '2026-12-16T12:00:00.000Z';

function baseMission(overrides: Partial<Mission> = {}): Mission {
  return {
    id: 'mission-1',
    title: 'Ler um capítulo',
    description: 'Teste',
    kind: 'daily',
    metric: 'note',
    target: 2,
    progress: 0,
    xpReward: 10,
    coinReward: 5,
    createdAt: NOW,
    ...overrides,
  };
}

describe('missions', () => {
  it('generates deterministic daily missions for the same user and day', () => {
    const a = generateDailyMissions({ userId: 'u1', periodKey: '2026-12-16', now: NOW });
    const b = generateDailyMissions({ userId: 'u1', periodKey: '2026-12-16', now: NOW });
    expect(a.map((m) => m.id)).toEqual(b.map((m) => m.id));
    expect(a).toHaveLength(4);
    expect(new Set(a.map((m) => m.metric)).size).toBe(a.length);
  });

  it('expires weekly missions on the Sunday of the ISO week', () => {
    const [mission] = generateWeeklyMissions({ userId: 'u1', periodKey: '2026-W51', now: NOW, count: 1 });
    expect(mission?.expiresAt).toMatch(/T23:59:59\.999Z$/);
    expect(mission?.expiresAt?.slice(0, 10)).toBe('2026-12-20');
  });

  it('advances only matching metrics', () => {
    const mission = baseMission();
    const no = advanceMission(mission, { metric: 'quiz', amount: 1, occurredAt: NOW });
    expect(no.mission.progress).toBe(0);
    const yes = advanceMission(mission, { metric: 'note', amount: 1, occurredAt: NOW });
    expect(yes.mission.progress).toBe(1);
    expect(yes.completedNow).toBe(false);
  });

  it('completes exactly once and clamps progress', () => {
    const first = advanceMission(baseMission(), { metric: 'note', amount: 5, occurredAt: NOW });
    expect(first.mission.progress).toBe(2);
    expect(first.completedNow).toBe(true);
    const second = advanceMission(first.mission, { metric: 'note', amount: 1, occurredAt: NOW });
    expect(second.completedNow).toBe(false);
    expect(second.mission.progress).toBe(2);
  });

  it('counts a category only once for explore missions', () => {
    const mission = baseMission({ metric: 'explore_category', target: 3, progress: 0 });
    const a = advanceMission(mission, { metric: 'explore_category', amount: 1, categoryId: 'philosophy', occurredAt: NOW });
    const again = advanceMission(a.mission, { metric: 'explore_category', amount: 1, categoryId: 'philosophy', occurredAt: NOW });
    expect(again.mission.progress).toBe(1);
    const b = advanceMission(again.mission, { metric: 'explore_category', amount: 1, categoryId: 'science', occurredAt: NOW });
    expect(b.mission.progress).toBe(2);
  });

  it('does not punish an expired mission by removing progress', () => {
    const mission = baseMission({ progress: 1, expiresAt: '2026-12-15T23:59:59.999Z' });
    expect(missionState(mission, NOW)).toBe('expired');
    expect(mission.progress).toBe(1);
  });

  it('reports progress between 0 and 1', () => {
    expect(missionProgress(baseMission({ progress: 1, target: 2 }))).toBe(0.5);
    expect(missionProgress(baseMission({ progress: 9, target: 2 }))).toBe(1);
    expect(missionProgress(baseMission({ target: 0 }))).toBe(1);
  });
});
