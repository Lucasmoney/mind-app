import type { DailyUsage, EconomyState } from '@mind/core';

/**
 * Pure glue between the database and @mind/core's economy engine.
 * Kept separate so it can be unit tested without Prisma.
 */

export function dayKeyOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function buildEconomyState(
  profile: { xp: number; coins: number },
  usage: DailyUsage,
  dayKey: string,
  processedKeys: string[] = [],
): EconomyState {
  return {
    xp: profile.xp,
    coins: profile.coins,
    processedKeys,
    daily: { [dayKey]: usage },
  };
}

/** Ledger keys are unique per reward, currency included. */
export function rewardLedgerKeys(key: string): { xp: string; coins: string } {
  return { xp: `reward:${key}:xp`, coins: `reward:${key}:coins` };
}
