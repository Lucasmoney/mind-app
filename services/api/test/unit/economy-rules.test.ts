import { describe, expect, it } from 'vitest';
import { DEFAULT_ECONOMY_CONFIG, creditReward, spendCoins, type RewardEvent } from '@mind/core';
import { buildEconomyState, dayKeyOf, rewardLedgerKeys } from '../../src/modules/economy/economy.rules.js';

const event: RewardEvent = {
  id: 'event-1',
  activity: 'note',
  contentId: 'note-1',
  occurredAt: '2026-12-16T12:00:00.000Z',
};
const freshUsage = { xp: 0, coins: 0, watchRewards: 0 };

describe('economy glue over @mind/core', () => {
  it('builds a state the core engine accepts', () => {
    const state = buildEconomyState({ xp: 10, coins: 5 }, freshUsage, dayKeyOf(new Date(event.occurredAt)));
    const result = creditReward(state, event);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.granted.xp).toBeGreaterThan(0);
      expect(result.granted.coins).toBeGreaterThan(0);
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
