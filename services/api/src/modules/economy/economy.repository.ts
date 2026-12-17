import type { Prisma, PrismaClient } from '@prisma/client';
import type { DailyUsage, RewardActivity } from '@mind/core';
import { REWARD_ACTIVITIES } from '../../lib/activities.js';
import { verifyAction, type ActionContext } from './action-evidence.js';

type Db = PrismaClient | Prisma.TransactionClient;

const WATCH_SOURCES = ['watch_educational', 'watch_documentary', 'watch_philosophy', 'watch_entertainment'] as const;

function baseRepository(db: Db) {
  return {
    findProfile(userId: string) {
      return db.profile.findUnique({ where: { userId } });
    },

    incrementProfile(userId: string, xp: number, coins: number) {
      return db.profile.update({
        where: { userId },
        data: { xp: { increment: xp }, coins: { increment: coins } },
      });
    },

    /** Atomic guard: fails (count 0) instead of ever going below zero. */
    async tryDecrementCoins(userId: string, amount: number): Promise<boolean> {
      const result = await db.profile.updateMany({
        where: { userId, coins: { gte: amount } },
        data: { coins: { decrement: amount } },
      });
      return result.count === 1;
    },

    findLedgerByKey(idempotencyKey: string) {
      return db.ledgerEntry.findUnique({ where: { idempotencyKey } });
    },

    createLedgerEntry(data: Prisma.LedgerEntryUncheckedCreateInput) {
      return db.ledgerEntry.create({ data });
    },

    listLedger(userId: string, input: { take: number; cursor?: string; currency?: 'xp' | 'coins' }) {
      return db.ledgerEntry.findMany({
        where: { userId, ...(input.currency ? { currency: input.currency } : {}) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: input.take,
        ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
      });
    },

    /** XP/coins earned today through rewardable activities (caps use this). */
    async todayUsage(userId: string, since: Date): Promise<DailyUsage> {
      const [grouped, watchRewards] = await Promise.all([
        db.ledgerEntry.groupBy({
          by: ['currency'],
          where: {
            userId,
            createdAt: { gte: since },
            amount: { gt: 0 },
            source: { in: [...REWARD_ACTIVITIES] },
          },
          _sum: { amount: true },
        }),
        db.ledgerEntry.count({
          where: {
            userId,
            createdAt: { gte: since },
            currency: 'xp',
            source: { in: [...WATCH_SOURCES] },
          },
        }),
      ]);
      return {
        xp: grouped.find((row) => row.currency === 'xp')?._sum.amount ?? 0,
        coins: grouped.find((row) => row.currency === 'coins')?._sum.amount ?? 0,
        watchRewards,
      };
    },

    verifyAction(userId: string, activity: RewardActivity, contentId: string): Promise<ActionContext> {
      return verifyAction(db, userId, activity, contentId);
    },

    findEquipment(id: string) {
      return db.equipment.findUnique({ where: { id } });
    },
    findPet(id: string) {
      return db.pet.findUnique({ where: { id } });
    },
    findInventoryByEquipment(userId: string, equipmentId: string) {
      return db.inventoryItem.findFirst({ where: { userId, equipmentId } });
    },
    findInventoryByPet(userId: string, petId: string) {
      return db.inventoryItem.findFirst({ where: { userId, petId } });
    },
    createInventory(data: {
      userId: string;
      kind: 'equipment' | 'pet';
      equipmentId?: string;
      petId?: string;
    }) {
      return db.inventoryItem.create({ data });
    },

    findPersonalReward(userId: string, id: string) {
      return db.personalReward.findFirst({ where: { id, userId } });
    },
    findRedemptionByKey(userId: string, idempotencyKey: string) {
      return db.rewardRedemption.findFirst({ where: { userId, idempotencyKey } });
    },
    createRedemption(data: {
      userId: string;
      rewardId: string;
      rewardTitle: string;
      costCoins: number;
      idempotencyKey: string;
    }) {
      return db.rewardRedemption.create({ data });
    },
  };
}

export type EconomyTxRepository = ReturnType<typeof baseRepository>;

export function createEconomyRepository(prisma: PrismaClient) {
  return {
    ...baseRepository(prisma),
    runInTransaction<T>(
      fn: (tx: EconomyTxRepository, client: Prisma.TransactionClient) => Promise<T>,
    ): Promise<T> {
      return prisma.$transaction((client) => fn(baseRepository(client), client));
    },
  };
}

export type EconomyRepository = ReturnType<typeof createEconomyRepository>;
