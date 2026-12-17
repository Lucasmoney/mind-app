import { randomUUID } from 'node:crypto';
import {
  DEFAULT_ECONOMY_CONFIG,
  createEconomyState,
  creditReward,
  isYoutubeRestrictedActivity,
  levelFromXp,
  rewardKey,
  type RewardEvent,
} from '@mind/core';
import { conflict, notFound, unprocessable } from '../../lib/errors.js';
import { startOfUtcDay } from '../../lib/time.js';
import { advanceMissions } from '../missions/missions.advance.js';
import { isUniqueViolation } from '../knowledge/evidence.js';
import { missionEventsForAction } from './action-evidence.js';
import { buildEconomyState, dayKeyOf, rewardLedgerKeys } from './economy.rules.js';
import type { EconomyRepository } from './economy.repository.js';
import type { YOUTUBE_RESTRICTED_ACTIVITY_ALIASES } from './economy.schemas.js';

export interface EconomyServiceDeps {
  repository: EconomyRepository;
  now?: () => Date;
}

export function createEconomyService(deps: EconomyServiceDeps) {
  const { repository } = deps;
  const now = deps.now ?? (() => new Date());

  function balanceFrom(profile: { xp: number; coins: number }) {
    const levelProgress = levelFromXp(profile.xp);
    return { xp: profile.xp, coins: profile.coins, level: levelProgress.level, levelProgress };
  }

  async function balance(userId: string) {
    const profile = await repository.findProfile(userId);
    if (!profile) throw notFound('Perfil');
    return balanceFrom(profile);
  }

  async function ledger(userId: string, query: { limit: number; cursor?: string; currency?: 'xp' | 'coins' }) {
    const rows = await repository.listLedger(userId, {
      take: query.limit,
      ...(query.cursor ? { cursor: query.cursor } : {}),
      ...(query.currency ? { currency: query.currency } : {}),
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        currency: row.currency,
        amount: row.amount,
        source: row.source,
        sourceId: row.sourceId,
        balanceAfter: row.balanceAfter,
        ...(row.metadata ? { metadata: row.metadata } : {}),
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: rows.length === query.limit ? (rows[rows.length - 1]?.id ?? null) : null,
    };
  }

  /**
   * Pay one verified learning action. Idempotency, daily caps and the watch
   * evidence rules all come from @mind/core; the ledger's unique key makes a
   * duplicate physically impossible even under concurrent requests.
   */
  async function reward(
    userId: string,
    input: {
      activity: RewardEvent['activity'] | (typeof YOUTUBE_RESTRICTED_ACTIVITY_ALIASES)[number];
      contentId: string;
    },
  ) {
    const at = now();
    if (isYoutubeRestrictedActivity(input.activity)) {
      const blocked = creditReward(createEconomyState(), {
        id: `${userId}:${input.contentId}`,
        activity: input.activity as RewardEvent['activity'],
        contentId: input.contentId,
        occurredAt: at.toISOString(),
      });
      if (!blocked.ok) throw unprocessable(blocked.reason, blocked.message);
    }

    const activity = input.activity as RewardEvent['activity'];
    const context = await repository.verifyAction(userId, activity, input.contentId);
    const event: RewardEvent = {
      id: `${userId}:${input.contentId}`,
      activity,
      contentId: input.contentId,
      occurredAt: at.toISOString(),
      ...(context.evidence ? { evidence: context.evidence } : {}),
    };
    const key = rewardKey(event);
    const ledgerKeys = rewardLedgerKeys(key);

    try {
      return await repository.runInTransaction(async (tx, client) => {
        const profile = await tx.findProfile(userId);
        if (!profile) throw notFound('Perfil');

        if (await tx.findLedgerByKey(ledgerKeys.xp)) {
          throw conflict('duplicate_reward', 'Esta recompensa já foi recebida.');
        }

        const usage = await tx.todayUsage(userId, startOfUtcDay(at));
        const state = buildEconomyState(profile, usage, dayKeyOf(at));
        const result = creditReward(state, event, DEFAULT_ECONOMY_CONFIG);
        if (!result.ok) {
          if (result.reason === 'daily_cap' || result.reason === 'duplicate_reward') {
            throw conflict(result.reason, result.message);
          }
          throw unprocessable(result.reason, result.message);
        }

        if (result.granted.xp > 0) {
          await tx.createLedgerEntry({
            userId,
            currency: 'xp',
            amount: result.granted.xp,
            source: activity,
            sourceId: input.contentId,
            idempotencyKey: ledgerKeys.xp,
            balanceAfter: profile.xp + result.granted.xp,
          });
        }
        if (result.granted.coins > 0) {
          await tx.createLedgerEntry({
            userId,
            currency: 'coins',
            amount: result.granted.coins,
            source: activity,
            sourceId: input.contentId,
            idempotencyKey: ledgerKeys.coins,
            balanceAfter: profile.coins + result.granted.coins,
          });
        }

        const updated = await tx.incrementProfile(userId, result.granted.xp, result.granted.coins);
        const missionRows = await advanceMissions(client, userId, missionEventsForAction(context, at), at);

        return {
          reward: { activity, key, granted: result.granted, clipped: result.clipped },
          balance: balanceFrom(updated),
          missions: missionRows.map((mission) => ({
            id: mission.id,
            title: mission.title,
            progress: mission.progress,
            target: mission.target,
            completedAt: mission.completedAt?.toISOString() ?? null,
          })),
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('duplicate_reward', 'Esta recompensa já foi recebida.');
      throw error;
    }
  }

  async function purchase(userId: string, input: { kind: 'equipment' | 'pet'; itemId: string }) {
    try {
      return await repository.runInTransaction(async (tx) => {
        const item =
          input.kind === 'equipment' ? await tx.findEquipment(input.itemId) : await tx.findPet(input.itemId);
        if (!item) throw notFound(input.kind === 'equipment' ? 'Equipamento' : 'Mascote');

        const existing =
          input.kind === 'equipment'
            ? await tx.findInventoryByEquipment(userId, item.id)
            : await tx.findInventoryByPet(userId, item.id);
        if (existing) {
          const profile = await tx.findProfile(userId);
          return { duplicate: true, inventoryItem: existing, balance: profile ? balanceFrom(profile) : null };
        }

        const purchaseKey = `${input.kind}:${item.id}`;
        if (await tx.findLedgerByKey(`purchase:${purchaseKey}`)) {
          throw conflict('duplicate_purchase', 'Esta compra já foi processada.');
        }

        const paid = await tx.tryDecrementCoins(userId, item.priceCoins);
        if (!paid) throw conflict('insufficient_coins', 'Moedas insuficientes para esta compra.');

        const profile = await tx.findProfile(userId);
        if (!profile) throw notFound('Perfil');

        await tx.createLedgerEntry({
          userId,
          currency: 'coins',
          amount: -item.priceCoins,
          source: 'purchase',
          sourceId: purchaseKey,
          idempotencyKey: `purchase:${purchaseKey}`,
          balanceAfter: profile.coins,
        });
        const inventoryItem = await tx.createInventory({
          userId,
          kind: input.kind,
          ...(input.kind === 'equipment' ? { equipmentId: item.id } : { petId: item.id }),
        });
        return { duplicate: false, inventoryItem, balance: balanceFrom(profile) };
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('duplicate_purchase', 'Esta compra já foi processada.');
      throw error;
    }
  }

  async function redeem(userId: string, input: { rewardId: string; idempotencyKey?: string }) {
    const key = input.idempotencyKey ?? randomUUID();
    return repository.runInTransaction(async (tx) => {
      const rewardRow = await tx.findPersonalReward(userId, input.rewardId);
      if (!rewardRow) throw notFound('Recompensa pessoal');

      const existing = await tx.findRedemptionByKey(userId, key);
      if (existing) {
        const profile = await tx.findProfile(userId);
        return { duplicate: true, redemption: existing, balance: profile ? balanceFrom(profile) : null };
      }

      const paid = await tx.tryDecrementCoins(userId, rewardRow.costCoins);
      if (!paid) throw conflict('insufficient_coins', 'Moedas insuficientes para resgatar esta recompensa.');

      const profile = await tx.findProfile(userId);
      if (!profile) throw notFound('Perfil');

      await tx.createLedgerEntry({
        userId,
        currency: 'coins',
        amount: -rewardRow.costCoins,
        source: 'redeem',
        sourceId: `${rewardRow.id}:${key}`,
        idempotencyKey: `redeem:${key}`,
        balanceAfter: profile.coins,
      });
      const redemption = await tx.createRedemption({
        userId,
        rewardId: rewardRow.id,
        rewardTitle: rewardRow.title,
        costCoins: rewardRow.costCoins,
        idempotencyKey: key,
      });
      return { duplicate: false, redemption, balance: balanceFrom(profile) };
    });
  }

  return { balance, ledger, reward, purchase, redeem };
}

export type EconomyService = ReturnType<typeof createEconomyService>;
