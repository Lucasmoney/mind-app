import { advanceMission, type Mission as CoreMission, type MissionEvent } from '@mind/core';
import type { Mission, PrismaClient } from '@prisma/client';

/**
 * Mission progression shared by every module that performs a real learning
 * action. It never accepts a client-declared metric: callers pass events that
 * were derived from verified action evidence (see economy/action-evidence.ts).
 */

export type MissionDb = Pick<PrismaClient, 'mission' | 'missionProgress'>;

export function toCoreMission(row: Mission): CoreMission {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    kind: row.kind,
    metric: row.metric,
    target: row.target,
    progress: row.progress,
    xpReward: row.xpReward,
    coinReward: row.coinReward,
    ...(row.expiresAt ? { expiresAt: row.expiresAt.toISOString() } : {}),
    ...(row.completedAt ? { completedAt: row.completedAt.toISOString() } : {}),
    ...(row.claimedAt ? { claimedAt: row.claimedAt.toISOString() } : {}),
    ...(row.sourceVideoId ? { sourceVideoId: row.sourceVideoId } : {}),
    createdAt: row.createdAt.toISOString(),
    progressContexts: row.progressContexts,
  };
}

export async function advanceMissions(
  db: MissionDb,
  userId: string,
  events: MissionEvent[],
  now: Date = new Date(),
): Promise<Mission[]> {
  if (events.length === 0) return [];

  const active = await db.mission.findMany({
    where: {
      userId,
      claimedAt: null,
      completedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
  });

  const updated: Mission[] = [];
  for (const row of active) {
    let mission = toCoreMission(row);
    const startProgress = mission.progress;
    let completedNow = false;
    const applied: MissionEvent[] = [];

    for (const event of events) {
      const result = advanceMission(mission, event);
      if (result.mission.progress !== mission.progress || result.completedNow) {
        applied.push(event);
        mission = result.mission;
        if (result.completedNow) completedNow = true;
      }
    }

    if (mission.progress === startProgress && !completedNow) continue;

    const updatedRow = await db.mission.update({
      where: { id: row.id },
      data: {
        progress: mission.progress,
        progressContexts: mission.progressContexts ?? [],
        ...(completedNow && mission.completedAt ? { completedAt: new Date(mission.completedAt) } : {}),
      },
    });

    if (applied.length > 0) {
      await db.missionProgress.createMany({
        data: applied.map((event) => ({
          userId,
          missionId: row.id,
          metric: event.metric,
          amount: event.amount,
          categoryId: event.categoryId ?? null,
          occurredAt: new Date(event.occurredAt),
        })),
      });
    }
    updated.push(updatedRow);
  }
  return updated;
}
