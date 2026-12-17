import type { EquipmentSlot } from '@mind/core';
import { badRequest, notFound } from '../../lib/errors.js';
import { requireOwned } from '../../lib/ownership.js';
import type { ShopRepository } from './shop.repository.js';

export function createShopService(repository: ShopRepository) {
  return {
    async catalog(userId: string, kind?: 'equipment' | 'pet') {
      const [equipment, pets, inventory] = await Promise.all([
        kind === 'pet' ? Promise.resolve([]) : repository.listEquipment(),
        kind === 'equipment' ? Promise.resolve([]) : repository.listPets(),
        repository.listInventory(userId),
      ]);
      const ownedEquipment = new Set(inventory.flatMap((item) => (item.equipmentId ? [item.equipmentId] : [])));
      const ownedPets = new Set(inventory.flatMap((item) => (item.petId ? [item.petId] : [])));
      return {
        equipment: equipment.map((item) => ({ ...item, owned: ownedEquipment.has(item.id) })),
        pets: pets.map((item) => ({ ...item, owned: ownedPets.has(item.id) })),
      };
    },

    async inventory(userId: string, kind?: 'equipment' | 'pet' | 'egg' | 'potion' | 'cosmetic') {
      const items = await repository.listInventory(userId, kind);
      return {
        items: items.map((item) => ({
          id: item.id,
          kind: item.kind,
          quantity: item.quantity,
          equipped: item.equipped,
          acquiredAt: item.acquiredAt.toISOString(),
          equipment: item.equipment,
          pet: item.pet,
        })),
      };
    },

    async equip(userId: string, inventoryId: string, equipped: boolean) {
      const item = requireOwned(await repository.findInventoryItem(userId, inventoryId), userId, 'Item');
      const profile = await repository.findProfile(userId);
      if (!profile) throw notFound('Perfil');

      if (!equipped) {
        await repository.updateInventoryItem(item.id, { equipped: false });
        const slots = (profile.equipped ?? {}) as Record<string, string>;
        if (item.equipment) {
          const slot = item.equipment.slot;
          if (slots[slot] === item.equipment.id) delete slots[slot];
          await repository.updateProfile(userId, { equipped: slots });
        }
        if (item.petId && profile.activePetId === item.petId) {
          await repository.updateProfile(userId, { activePetId: null });
        }
        return { equipped: false };
      }

      if (item.equipment) {
        const slot = item.equipment.slot as EquipmentSlot;
        const sameSlot = await repository.listEquippedForSlot(userId, slot);
        const ids = sameSlot.map((row) => row.id).filter((id) => id !== item.id);
        if (ids.length > 0) await repository.updateInventoryMany(ids, false);
        await repository.updateInventoryItem(item.id, { equipped: true });
        const slots = { ...((profile.equipped ?? {}) as Record<string, string>), [slot]: item.equipment.id };
        await repository.updateProfile(userId, { equipped: slots });
        return { equipped: true, slot, equipmentId: item.equipment.id };
      }

      if (item.petId) {
        const otherPets = await repository.listInventory(userId, 'pet');
        const equippedPets = otherPets.filter((pet) => pet.equipped && pet.id !== item.id);
        if (equippedPets.length > 0) {
          await repository.updateInventoryMany(
            equippedPets.map((pet) => pet.id),
            false,
          );
        }
        await repository.updateInventoryItem(item.id, { equipped: true });
        await repository.updateProfile(userId, { activePetId: item.petId });
        return { equipped: true, petId: item.petId };
      }

      throw badRequest('Este item não pode ser equipado.');
    },

    listPersonalRewards(userId: string) {
      return repository.listPersonalRewards(userId);
    },

    async createPersonalReward(userId: string, data: { title: string; costCoins: number; icon: string }) {
      return repository.createPersonalReward(userId, data);
    },

    async updatePersonalReward(
      userId: string,
      id: string,
      data: { title?: string; costCoins?: number; icon?: string },
    ) {
      requireOwned(await repository.findPersonalReward(userId, id), userId, 'Recompensa pessoal');
      return repository.updatePersonalReward(id, data);
    },

    async deletePersonalReward(userId: string, id: string) {
      requireOwned(await repository.findPersonalReward(userId, id), userId, 'Recompensa pessoal');
      await repository.deletePersonalReward(id);
      return { deleted: true };
    },

    async redemptions(userId: string) {
      const rows = await repository.listRedemptions(userId, 50);
      return { items: rows.map((row) => ({ ...row, redeemedAt: row.redeemedAt.toISOString() })) };
    },
  };
}

export type ShopService = ReturnType<typeof createShopService>;
