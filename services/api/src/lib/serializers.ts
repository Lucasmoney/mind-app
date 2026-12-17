import type { Profile, User } from '@prisma/client';
import { levelFromXp } from '@mind/core';
import type { EquipmentSlot } from '@mind/core';

/** The only shape of a user that may leave the API. Never includes hashes. */
export function publicUser(user: User): {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
} {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt.toISOString(),
  };
}

export function publicProfile(profile: Profile): {
  userId: string;
  avatarSeed: string;
  level: number;
  xp: number;
  coins: number;
  title: string;
  equipped: Partial<Record<EquipmentSlot, string>>;
  activePetId?: string;
  knowledgeApplied: number;
  levelProgress: ReturnType<typeof levelFromXp>;
} {
  const progress = levelFromXp(profile.xp);
  return {
    userId: profile.userId,
    avatarSeed: profile.avatarSeed,
    level: progress.level,
    xp: profile.xp,
    coins: profile.coins,
    title: profile.title,
    equipped: (profile.equipped ?? {}) as Partial<Record<EquipmentSlot, string>>,
    ...(profile.activePetId ? { activePetId: profile.activePetId } : {}),
    knowledgeApplied: profile.knowledgeApplied,
    levelProgress: progress,
  };
}
