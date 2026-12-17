import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ECONOMY_CONFIG,
  createEconomyState,
  creditGrant,
  creditReward,
  levelFromXp,
  spendCoins,
  withEconomyOverrides,
  type RewardActivity,
  type RewardEvent,
} from '../src/index';

const NOW = '2026-12-16T12:00:00.000Z';
const EXPECTED_YOUTUBE_POLICY_MSG =
  'Pelas políticas do YouTube, assistir ou interagir com vídeos não gera XP nem moedas. Conclua anotações, mapas mentais, quizzes, ações práticas ou missões pessoais do MIND.';

function event(activity: RewardActivity, overrides: Partial<RewardEvent> = {}): RewardEvent {
  return {
    id: `event-${activity}`,
    activity,
    contentId: `${activity}-1`,
    occurredAt: NOW,
    ...overrides,
  };
}

describe('economy', () => {
  it('blocks all YouTube watch activities with youtube_policy_restricted and 0 XP / 0 coins', () => {
    const baseState = createEconomyState({ xp: 10, coins: 20 });
    const watchActivities: RewardActivity[] = [
      'watch_educational',
      'watch_documentary',
      'watch_philosophy',
      'watch_entertainment',
    ];

    for (const activity of watchActivities) {
      const result = creditReward(
        baseState,
        event(activity, {
          contentId: `video-${activity}`,
          evidence: { completionRatio: 1, foregroundSeconds: 600, backgroundOnly: false },
        }),
      );
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.reason).toBe('youtube_policy_restricted');
      expect(result.message).toBe(EXPECTED_YOUTUBE_POLICY_MSG);
      expect(result.state).toEqual(baseState);
    }
  });

  it('blocks any YouTube interaction aliases (like/share/subscribe/comment)', () => {
    const baseState = createEconomyState({ xp: 5, coins: 15 });
    for (const alias of ['like', 'share', 'subscribe', 'comment', 'youtube_like', 'youtube_subscribe']) {
      const result = creditReward(baseState, {
        id: `evt-${alias}`,
        activity: alias as RewardActivity,
        contentId: 'yt-123',
        occurredAt: NOW,
      });
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.reason).toBe('youtube_policy_restricted');
      expect(result.state).toEqual(baseState);
    }
  });

  it('rewards independent MIND learning activities (note, mindmap, quiz, apply, project)', () => {
    let state = createEconomyState();

    const note = creditReward(state, event('note'));
    expect(note.ok).toBe(true);
    if (!note.ok) return;
    expect(note.granted).toEqual({ xp: 15, coins: 5 });
    state = note.state;

    const mindmap = creditReward(state, event('mindmap'));
    expect(mindmap.ok).toBe(true);
    if (!mindmap.ok) return;
    expect(mindmap.granted).toEqual({ xp: 20, coins: 10 });
    state = mindmap.state;

    const quiz = creditReward(state, event('quiz'));
    expect(quiz.ok).toBe(true);
    if (!quiz.ok) return;
    expect(quiz.granted).toEqual({ xp: 15, coins: 5 });
    state = quiz.state;

    const apply = creditReward(state, event('apply'));
    expect(apply.ok).toBe(true);
    if (!apply.ok) return;
    expect(apply.granted).toEqual({ xp: 40, coins: 20 });
    state = apply.state;

    const project = creditReward(state, event('project'));
    expect(project.ok).toBe(true);
    if (!project.ok) return;
    expect(project.granted).toEqual({ xp: 60, coins: 30 });
    expect(project.state.xp).toBe(15 + 20 + 15 + 40 + 60);
    expect(project.state.coins).toBe(5 + 10 + 5 + 20 + 30);
  });

  it('never rewards the same independent activity and content twice', () => {
    const first = creditReward(createEconomyState(), event('note', { contentId: 'note-1' }));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = creditReward(first.state, event('note', { id: 'event-2', contentId: 'note-1' }));
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.reason).toBe('duplicate_reward');
    expect(second.state.xp).toBe(15);
  });

  it('clips rewards at the daily cap instead of going negative or infinite', () => {
    const config = withEconomyOverrides({ daily: { xpCap: 25, coinCap: 8, watchRewardCap: 0 } });
    const first = creditReward(createEconomyState(), event('note'), config);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = creditReward(first.state, event('mindmap'), config);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.granted).toEqual({ xp: 10, coins: 3 });
    expect(second.clipped).toBe(true);
    expect(second.state.xp).toBe(25);
    expect(second.state.coins).toBe(8);
  });

  it('rejects further rewards once daily cap is fully reached', () => {
    const config = withEconomyOverrides({ daily: { xpCap: 15, coinCap: 5, watchRewardCap: 0 } });
    const first = creditReward(createEconomyState(), event('note'), config);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = creditReward(first.state, event('quiz'), config);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.reason).toBe('daily_cap');
  });

  it('pays practical application and projects more than notes or quizzes', () => {
    const noted = creditReward(createEconomyState(), event('note'));
    const applied = creditReward(createEconomyState(), event('apply'));
    const projected = creditReward(createEconomyState(), event('project'));
    expect(noted.ok && applied.ok && projected.ok).toBe(true);
    if (!noted.ok || !applied.ok || !projected.ok) return;
    expect(applied.granted.xp).toBeGreaterThan(noted.granted.xp);
    expect(applied.granted.coins).toBeGreaterThan(noted.granted.coins);
    expect(projected.granted.xp).toBeGreaterThan(applied.granted.xp);
  });

  it('keeps the state untouched when a reward is rejected', () => {
    const state = createEconomyState({ xp: 7, coins: 3 });
    const result = creditReward(state, event('watch_educational', { contentId: 'v-1' }));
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

  it('grants a fixed reward once and only once for personal missions and challenges', () => {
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
    expect(DEFAULT_ECONOMY_CONFIG.rewards.watch_educational).toEqual({ xp: 0, coins: 0 });
    expect(custom.daily).toEqual(DEFAULT_ECONOMY_CONFIG.daily);
  });
});
