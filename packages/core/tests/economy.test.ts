import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ECONOMY_CONFIG,
  createEconomyState,
  creditGrant,
  creditReward,
  levelFromXp,
  spendCoins,
  withEconomyOverrides,
  type RewardEvent,
} from '../src/index';

const NOW = '2026-12-16T12:00:00.000Z';

function watch(overrides: Partial<RewardEvent> = {}): RewardEvent {
  return {
    id: 'event-1',
    activity: 'watch_educational',
    contentId: 'video-1',
    occurredAt: NOW,
    evidence: { completionRatio: 0.95, foregroundSeconds: 120, backgroundOnly: false },
    ...overrides,
  };
}

describe('economy', () => {
  it('rewards a completed educational video watched in the foreground', () => {
    const state = createEconomyState();
    const result = creditReward(state, watch());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.granted).toEqual({ xp: 20, coins: 10 });
    expect(result.state.xp).toBe(20);
    expect(result.state.coins).toBe(10);
  });

  it('never rewards the same content twice', () => {
    const first = creditReward(createEconomyState(), watch());
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = creditReward(first.state, watch({ id: 'event-2' }));
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.reason).toBe('duplicate_reward');
    expect(second.state.xp).toBe(20);
  });

  it('rejects passive background playback', () => {
    const result = creditReward(createEconomyState(), watch({ evidence: { completionRatio: 1, foregroundSeconds: 300, backgroundOnly: true } }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('passive_playback');
  });

  it('rejects an incomplete watch', () => {
    const result = creditReward(createEconomyState(), watch({ evidence: { completionRatio: 0.4, foregroundSeconds: 300 } }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('incomplete_watch');
  });

  it('rejects a watch with almost no foreground time', () => {
    const result = creditReward(createEconomyState(), watch({ evidence: { completionRatio: 1, foregroundSeconds: 5 } }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('insufficient_foreground');
  });

  it('clips rewards at the daily cap instead of going negative or infinite', () => {
    const config = withEconomyOverrides({ daily: { xpCap: 25, coinCap: 12, watchRewardCap: 8 } });
    const first = creditReward(createEconomyState(), watch(), config);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = creditReward(
      first.state,
      { id: 'note-1', activity: 'note', contentId: 'video-1', occurredAt: NOW },
      config,
    );
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.granted).toEqual({ xp: 5, coins: 2 });
    expect(second.clipped).toBe(true);
    expect(second.state.xp).toBe(25);
    expect(second.state.coins).toBe(12);
  });

  it('limits how many videos pay per day', () => {
    const config = withEconomyOverrides({ daily: { xpCap: 1000, coinCap: 1000, watchRewardCap: 1 } });
    const first = creditReward(createEconomyState(), watch(), config);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = creditReward(first.state, watch({ id: 'event-2', contentId: 'video-2' }), config);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.reason).toBe('daily_cap');
  });

  it('pays application more than passive consumption', () => {
    const watched = creditReward(createEconomyState(), watch());
    const applied = creditReward(createEconomyState(), {
      id: 'apply-1',
      activity: 'apply',
      contentId: 'video-1',
      occurredAt: NOW,
    });
    expect(watched.ok && applied.ok).toBe(true);
    if (!watched.ok || !applied.ok) return;
    expect(applied.granted.xp).toBeGreaterThan(watched.granted.xp);
    expect(applied.granted.coins).toBeGreaterThan(watched.granted.coins);
  });

  it('keeps the state untouched when a reward is rejected', () => {
    const state = createEconomyState({ xp: 7, coins: 3 });
    const result = creditReward(state, watch({ evidence: { completionRatio: 0, foregroundSeconds: 0 } }));
    expect(result.ok).toBe(false);
    expect(result.state).toEqual(state);
  });

  it('debits coins once per purchase and refuses overdrafts', () => {
    const state = createEconomyState({ coins: 100 });
    const purchase = spendCoins(state, 40, 'cape-1');
    expect(purchase.ok).toBe(true);
    if (!purchase.ok) return;
    expect(purchase.balance).toBe(60);
    const again = spendCoins(purchase.state, 40, 'cape-1');
    expect(again.ok).toBe(false);
    if (again.ok) return;
    expect(again.reason).toBe('duplicate_purchase');
    const overdraft = spendCoins(purchase.state, 1000, 'cape-2');
    expect(overdraft.ok).toBe(false);
    if (overdraft.ok) return;
    expect(overdraft.reason).toBe('insufficient_coins');
  });

  it('computes levels from the configured curve', () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
    expect(levelFromXp(125).level).toBe(2);
    expect(levelFromXp(125).xpIntoLevel).toBe(25);
    expect(levelFromXp(225).level).toBe(3);
    expect(levelFromXp(1000).level).toBeGreaterThan(3);
  });

  it('grants a fixed reward once and only once', () => {
    const state = createEconomyState();
    const first = creditGrant(state, { key: 'mission:m1', xp: 40, coins: 20, occurredAt: NOW });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.state.xp).toBe(40);
    expect(first.state.coins).toBe(20);
    const second = creditGrant(first.state, { key: 'mission:m1', xp: 40, coins: 20, occurredAt: NOW });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.reason).toBe('duplicate_reward');
  });

  it('rejects invalid grants', () => {
    const state = createEconomyState();
    expect(creditGrant(state, { key: 'x', xp: -5, coins: 0, occurredAt: NOW }).ok).toBe(false);
    expect(creditGrant(state, { key: 'x', xp: 0, coins: 0, occurredAt: NOW }).ok).toBe(false);
  });

  it('merges admin overrides without mutating the defaults', () => {
    const custom = withEconomyOverrides({ rewards: { ...DEFAULT_ECONOMY_CONFIG.rewards, quiz: { xp: 99, coins: 99 } } });
    expect(custom.rewards.quiz).toEqual({ xp: 99, coins: 99 });
    expect(DEFAULT_ECONOMY_CONFIG.rewards.quiz).toEqual({ xp: 15, coins: 5 });
    expect(custom.daily).toEqual(DEFAULT_ECONOMY_CONFIG.daily);
  });
});
