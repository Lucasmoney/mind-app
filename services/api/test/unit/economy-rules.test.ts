import { describe, expect, it } from 'vitest';
import { DEFAULT_ECONOMY_CONFIG, creditGrant, creditReward, spendCoins, type RewardActivity, type RewardEvent } from '@mind/core';
import { buildEconomyState, dayKeyOf, rewardLedgerKeys } from '../../src/modules/economy/economy.rules.js';

const event: RewardEvent = {
  id: 'event-1',
  activity: 'note',
  contentId: 'note-1',
  occurredAt: '2026-12-16T12:00:00.000Z',
};
const freshUsage = { xp: 0, coins: 0, watchRewards: 0 };

describe('economy glue over @mind/core', () => {
  it('builds a state the core engine accepts for independent MIND activities', () => {
    for (const activity of ['note', 'mindmap', 'quiz', 'apply', 'project'] as const) {
      const state = buildEconomyState({ xp: 10, coins: 5 }, freshUsage, dayKeyOf(new Date(event.occurredAt)));
      const result = creditReward(state, { ...event, activity, contentId: `${activity}-1` });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.granted.xp).toBeGreaterThan(0);
        expect(result.granted.coins).toBeGreaterThan(0);
      }
    }
  });

  it('blocks all watch_* activities with youtube_policy_restricted and 0 XP/coins', () => {
    const watchActivities: RewardActivity[] = [
      'watch_educational',
      'watch_documentary',
      'watch_philosophy',
      'watch_entertainment',
    ];
    for (const activity of watchActivities) {
      const state = buildEconomyState({ xp: 10, coins: 5 }, freshUsage, '2026-12-16');
      const result = creditReward(state, {
        id: `watch-${activity}`,
        activity,
        contentId: 'video-1',
        occurredAt: event.occurredAt,
        evidence: { completionRatio: 1, foregroundSeconds: 600, backgroundOnly: false },
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toBe('youtube_policy_restricted');
        expect(result.state.xp).toBe(10);
        expect(result.state.coins).toBe(5);
      }
    }
  });

  it('supports independent mission grants via creditGrant', () => {
    const state = buildEconomyState({ xp: 0, coins: 0 }, freshUsage, '2026-12-16');
    const grant = creditGrant(state, { key: 'mission:personal-1', xp: 30, coins: 15, occurredAt: event.occurredAt });
    expect(grant.ok).toBe(true);
    if (grant.ok) {
      expect(grant.granted).toEqual({ xp: 30, coins: 15 });
    }
  });

  it('rejects the same reward key twice (idempotency)', () => {
    const key = `${event.activity}:${event.contentId}`;
    const state = buildEconomyState({ xp: 0, coins: 0 }, freshUsage, '2026-12-16', [key]);
    const result = creditReward(state, event);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('duplicate_reward');
  });

  it('produces one unique ledger key per currency', () => {
    const keys = rewardLedgerKeys('note:note-1');
    expect(keys.xp).toBe('reward:note:note-1:xp');
    expect(keys.coins).toBe('reward:note:note-1:coins');
    expect(keys.xp).not.toBe(keys.coins);
  });

  it('never spends more coins than the balance', () => {
    const state = buildEconomyState({ xp: 0, coins: 10 }, freshUsage, '2026-12-16');
    const tooExpensive = spendCoins(state, 11, 'item-1');
    expect(tooExpensive.ok).toBe(false);
    if (!tooExpensive.ok) expect(tooExpensive.reason).toBe('insufficient_coins');

    const ok = spendCoins(state, 10, 'item-1');
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.balance).toBe(0);

    const again = spendCoins(ok.ok ? ok.state : state, 10, 'item-1');
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.reason).toBe('duplicate_purchase');
  });

  it('caps rewards by the daily limit instead of going over it', () => {
    const cappedUsage = { xp: DEFAULT_ECONOMY_CONFIG.daily.xpCap, coins: DEFAULT_ECONOMY_CONFIG.daily.coinCap, watchRewards: 0 };
    const state = buildEconomyState({ xp: 0, coins: 0 }, cappedUsage, '2026-12-16');
    const result = creditReward(state, event);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('daily_cap');
  });
});
