import type { UserPreferences } from '@prisma/client';
import { unauthorized } from '../../lib/errors.js';
import { publicProfile, publicUser } from '../../lib/serializers.js';
import type { MeRepository } from './me.repository.js';
import type { PreferencesInput } from './me.schemas.js';

export function createMeService(repository: MeRepository) {
  async function getMe(userId: string) {
    const user = await repository.findUser(userId);
    if (!user) throw unauthorized('Usuário não encontrado.', 'invalid_token');
    return { user: publicUser(user), profile: user.profile ? publicProfile(user.profile) : null };
  }

  async function updateMe(userId: string, input: { displayName?: string }) {
    const user = await repository.updateUser(userId, input);
    return { user: publicUser(user), profile: user.profile ? publicProfile(user.profile) : null };
  }

  function presentPreferences(preferences: UserPreferences) {
    const { id: _id, updatedAt: _updatedAt, ...rest } = preferences;
    return rest;
  }

  async function getPreferences(userId: string) {
    const existing = await repository.findPreferences(userId);
    if (existing) return presentPreferences(existing);
    const created = await repository.upsertPreferences(userId, {});
    return presentPreferences(created);
  }

  async function updatePreferences(userId: string, patch: PreferencesInput) {
    const data: Record<string, unknown> = { ...patch };
    if (patch.mix) data.mix = patch.mix;
    const updated = await repository.upsertPreferences(userId, data);
    return presentPreferences(updated);
  }

  async function exportData(userId: string) {
    return repository.collectExport(userId);
  }

  async function deleteAccount(userId: string): Promise<void> {
    await repository.deleteUser(userId);
  }

  return { getMe, updateMe, getPreferences, updatePreferences, exportData, deleteAccount };
}

export type MeService = ReturnType<typeof createMeService>;
