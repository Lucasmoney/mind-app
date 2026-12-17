import {
  generateDailyMissions,
  generateWeeklyMissions,
  missionState,
  type Mission as CoreMission,
} from '@mind/core';
import { conflict, notFound } from '../../lib/errors.js';
import { isUniqueViolation } from '../knowledge/evidence.js';
import { dailyPeriodKey, weeklyPeriodKey } from '../../lib/time.js';
import type { MissionRepository } from './missions.repository.js';
import { advanceMissions, toCoreMission } from './missions.advance.js';
import type { MissionDb } from './missions.advance.js';
import type { MissionEvent } from '@mind/core';

export interface MissionServiceDeps {
  repository: MissionRepository;
  db: MissionDb;
  now?: () => Date;
}

export function createMissionService(deps: MissionServiceDeps) {
  const { repository, db } = deps;
  const now = deps.now ?? (() => new Date());

  function present(row: Parameters<typeof toCoreMission>[0], nowIso: string) {
    const mission = toCoreMission(row);
    return { ...mission, state: missionState(mission, nowIso) };
  }

  async function generate(userId: string, kind: 'daily' | 'weekly') {
    const at = now();
    const periodKey = kind === 'daily' ? dailyPeriodKey(at) : weeklyPeriodKey(at);
    const generated =
      kind === 'daily'
        ? generateDailyMissions({ userId, periodKey, now: at.toISOString() })
        : generateWeeklyMissions({ userId, periodKey, now: at.toISOString() });

    const rows = [];
    for (const mission of generated) {
      rows.push(
        await repository.upsertMission(userId, {
          key: mission.id,
          title: mission.title,
          description: mission.description,
          kind: mission.kind,
          metric: mission.metric,
          target: mission.target,
          xpReward: mission.xpReward,
          coinReward: mission.coinReward,
          periodKey,
          expiresAt: mission.expiresAt ? new Date(mission.expiresAt) : null,
        }),
      );
    }
    return rows.map((row) => present(row, at.toISOString()));
  }

  async function list(userId: string, kind?: 'daily' | 'weekly') {
    const at = now();
    const rows = await repository.listCurrent(
      userId,
      { daily: dailyPeriodKey(at), weekly: weeklyPeriodKey(at) },
      kind,
    );
    return { items: rows.map((row) => present(row, at.toISOString())), now: at.toISOString() };
  }

  /** Advance missions from already-verified events (never client-declared). */
  async function advance(userId: string, events: MissionEvent[]) {
    const rows = await advanceMissions(db, userId, events, now());
    return { updated: rows.map((row) => toCoreMission(row)) };
  }

  async function claim(userId: string, missionId: string) {
    try {
      return await repository.runInTransaction(async (tx) => {
        const mission = await tx.findMission(userId, missionId);
        if (!mission) throw notFound('Missão');
        if (mission.claimedAt) throw conflict('mission_already_claimed', 'Esta recompensa já foi resgatada.');
        if (!mission.completedAt) throw conflict('mission_not_completed', 'Conclua a missão antes de resgatar.');

        await tx.markClaimed(mission.id);
        const before = await tx.findProfile(userId);
        if (!before) throw notFound('Perfil');

        if (mission.xpReward > 0) {
          await tx.createLedgerEntry({
            userId,
            currency: 'xp',
            amount: mission.xpReward,
            source: 'mission',
            sourceId: mission.id,
            idempotencyKey: `mission:${mission.id}:xp`,
            balanceAfter: before.xp + mission.xpReward,
          });
        }
        if (mission.coinReward > 0) {
          await tx.createLedgerEntry({
            userId,
            currency: 'coins',
            amount: mission.coinReward,
            source: 'mission',
            sourceId: mission.id,
            idempotencyKey: `mission:${mission.id}:coins`,
            balanceAfter: before.coins + mission.coinReward,
          });
        }
        const profile = await tx.incrementProfile(userId, mission.xpReward, mission.coinReward);

        return {
          mission: { ...toCoreMission({ ...mission, claimedAt: new Date() }) },
          granted: { xp: mission.xpReward, coins: mission.coinReward },
          balance: { xp: profile.xp, coins: profile.coins },
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('mission_already_claimed', 'Esta recompensa já foi resgatada.');
      throw error;
    }
  }

  return { generate, list, advance, claim };
}

export type MissionService = ReturnType<typeof createMissionService>;
export type { CoreMission };
