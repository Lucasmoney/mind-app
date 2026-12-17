import type { PrismaClient } from '@prisma/client';

export function createShopRepository(prisma: PrismaClient) {
  return {
    listEquipment() {
      return prisma.equipment.findMany({ orderBy: [{ slot: 'asc' }, { priceCoins: 'asc' }] });
    },
    listPets() {
      return prisma.pet.findMany({ orderBy: { priceCoins: 'asc' } });
    },

    listInventory(userId: string, kind?: 'equipment' | 'pet' | 'egg' | 'potion' | 'cosmetic') {
      return prisma.inventoryItem.findMany({
        where: { userId, ...(kind ? { kind } : {}) },
        orderBy: { acquiredAt: 'desc' },
        include: { equipment: true, pet: true },
      });
    },
    findInventoryItem(userId: string, id: string) {
      return prisma.inventoryItem.findFirst({
        where: { id, userId },
        include: { equipment: true, pet: true },
      });
    },
    updateInventoryItem(id: string, data: { equipped: boolean }) {
      return prisma.inventoryItem.update({ where: { id }, data });
    },
    listEquippedForSlot(userId: string, slot: string) {
      return prisma.inventoryItem.findMany({
        where: { userId, equipped: true, equipment: { slot: slot as 'head' } },
      });
    },
    updateInventoryMany(ids: string[], equipped: boolean) {
      return prisma.inventoryItem.updateMany({ where: { id: { in: ids } }, data: { equipped } });
    },
    findProfile(userId: string) {
      return prisma.profile.findUnique({ where: { userId } });
    },
    updateProfile(userId: string, data: { equipped?: object; activePetId?: string | null }) {
      return prisma.profile.update({ where: { userId }, data });
    },

    listPersonalRewards(userId: string) {
      return prisma.personalReward.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    },
    findPersonalReward(userId: string, id: string) {
      return prisma.personalReward.findFirst({ where: { id, userId } });
    },
    createPersonalReward(userId: string, data: { title: string; costCoins: number; icon: string }) {
      return prisma.personalReward.create({ data: { userId, ...data } });
    },
    updatePersonalReward(id: string, data: { title?: string; costCoins?: number; icon?: string }) {
      return prisma.personalReward.update({ where: { id }, data });
    },
    deletePersonalReward(id: string) {
      return prisma.personalReward.delete({ where: { id } });
    },

    listRedemptions(userId: string, take: number) {
      return prisma.rewardRedemption.findMany({
        where: { userId },
        orderBy: { redeemedAt: 'desc' },
        take,
      });
    },
  };
}

export type ShopRepository = ReturnType<typeof createShopRepository>;
