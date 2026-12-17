import type { PrismaClient } from '@prisma/client';
import type { MissionKind, MissionMetric } from '@mind/core';

export function createMissionRepository(prisma: PrismaClient) {
  return {
    upsertMission(
      userId: string,
      mission: {
        key: string;
        title: string;
        description: string;
        kind: MissionKind;
        metric: MissionMetric;
        target: number;
        xpReward: number;
        coinReward: number;
        periodKey: string;
        expiresAt: Date | null;
      },
    ) {
      return prisma.mission.upsert({
        where: { userId_key: { userId, key: mission.key } },
        create: { userId, ...mission },
        // Never reset progress when regenerating: generation is idempotent.
        update: {},
      });
    },

    listCurrent(userId: string, periods: { daily: string; weekly: string }, kind?: 'daily' | 'weekly') {
      const filters =
        kind === 'daily'
          ? [{ kind: 'daily' as const, periodKey: periods.daily }]
          : kind === 'weekly'
            ? [{ kind: 'weekly' as const, periodKey: periods.weekly }]
            : [
                { kind: 'daily' as const, periodKey: periods.daily },
                { kind: 'weekly' as const, periodKey: periods.weekly },
              ];
      return prisma.mission.findMany({
        where: { userId, OR: filters },
        orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }],
      });
    },

    findMission(userId: string, id: string) {
      return prisma.mission.findFirst({ where: { id, userId } });
    },

    findProfile(userId: string) {
      return prisma.profile.findUnique({ where: { userId } });
    },

    runInTransaction<T>(fn: (tx: MissionTx) => Promise<T>): Promise<T> {
      return prisma.$transaction((client) =>
        fn({
          findMission: (userId, id) => client.mission.findFirst({ where: { id, userId } }),
          markClaimed: (id) => client.mission.update({ where: { id }, data: { claimedAt: new Date() } }),
          findProfile: (userId) => client.profile.findUnique({ where: { userId } }),
          incrementProfile: (userId, xp, coins) =>
            client.profile.update({
              where: { userId },
              data: { xp: { increment: xp }, coins: { increment: coins } },
            }),
          createLedgerEntry: (data) => client.ledgerEntry.create({ data }),
        }),
      );
    },
  };
}

export interface MissionTx {
  findMission(userId: string, id: string): Promise<import('@prisma/client').Mission | null>;
  markClaimed(id: string): Promise<import('@prisma/client').Mission>;
  findProfile(userId: string): Promise<import('@prisma/client').Profile | null>;
  incrementProfile(userId: string, xp: number, coins: number): Promise<import('@prisma/client').Profile>;
  createLedgerEntry(data: import('@prisma/client').Prisma.LedgerEntryUncheckedCreateInput): Promise<import('@prisma/client').LedgerEntry>;
}

export type MissionRepository = ReturnType<typeof createMissionRepository>;
