import type { ISODate, RewardActivity } from './types';

/**
 * Economy rules for MIND.
 *
 * The economy is intentionally server-authoritative: the mobile app can show a
 * balance, but only this pure engine (running inside the API) decides whether
 * an action earns XP or coins. The rules are data, not code, so an administrator
 * can change rewards without editing every screen.
 */

export interface RewardRule {
  xp: number;
  coins: number;
}

export interface EconomyConfig {
  version: string;
  rewards: Record<RewardActivity, RewardRule>;
  daily: {
    xpCap: number;
    coinCap: number;
    watchRewardCap: number;
  };
  watch: {
    /** Fraction of the video that must actually have played. */
    minCompletionRatio: number;
    /** Foreground seconds required; background playback never counts. */
    minForegroundSeconds: number;
  };
  level: {
    baseXp: number;
    stepXp: number;
  };
  signupBonus: RewardRule;
}

/**
 * Defaults mirror the product brief. They are starting values, not science:
 * applying knowledge pays more than passive consumption, and entertainment
 * pays little on purpose.
 */
export const DEFAULT_ECONOMY_CONFIG: EconomyConfig = {
  version: '2026-12-17.2',
  rewards: {
    watch_educational: { xp: 0, coins: 0 },
    watch_documentary: { xp: 0, coins: 0 },
    watch_philosophy: { xp: 0, coins: 0 },
    watch_entertainment: { xp: 0, coins: 0 },
    note: { xp: 15, coins: 5 },
    mindmap: { xp: 20, coins: 10 },
    quiz: { xp: 15, coins: 5 },
    apply: { xp: 40, coins: 20 },
    project: { xp: 60, coins: 30 },
  },
  daily: {
    xpCap: 320,
    coinCap: 160,
    watchRewardCap: 0,
  },
  watch: {
    minCompletionRatio: 0.9,
    minForegroundSeconds: 30,
  },
  level: {
    baseXp: 100,
    stepXp: 25,
  },
  signupBonus: { xp: 0, coins: 120 },
};

const ACTIVITIES = Object.keys(DEFAULT_ECONOMY_CONFIG.rewards) as RewardActivity[];

export function isRewardActivity(value: string): value is RewardActivity {
  return (ACTIVITIES as string[]).includes(value);
}

/** Deep-merge an admin-provided patch over the defaults without mutating it. */
export function withEconomyOverrides(patch: Partial<EconomyConfig>): EconomyConfig {
  return {
    ...DEFAULT_ECONOMY_CONFIG,
    ...patch,
    rewards: { ...DEFAULT_ECONOMY_CONFIG.rewards, ...(patch.rewards ?? {}) },
    daily: { ...DEFAULT_ECONOMY_CONFIG.daily, ...(patch.daily ?? {}) },
    watch: { ...DEFAULT_ECONOMY_CONFIG.watch, ...(patch.watch ?? {}) },
    level: { ...DEFAULT_ECONOMY_CONFIG.level, ...(patch.level ?? {}) },
    signupBonus: { ...DEFAULT_ECONOMY_CONFIG.signupBonus, ...(patch.signupBonus ?? {}) },
  };
}

export interface DailyUsage {
  xp: number;
  coins: number;
  watchRewards: number;
}

export interface EconomyState {
  xp: number;
  coins: number;
  /** Idempotency keys already paid out. Persisted with the account. */
  processedKeys: string[];
  daily: Record<string, DailyUsage>;
}

export function createEconomyState(init: Partial<EconomyState> = {}): EconomyState {
  return {
    xp: init.xp ?? 0,
    coins: init.coins ?? 0,
    processedKeys: [...(init.processedKeys ?? [])],
    daily: { ...(init.daily ?? {}) },
  };
}

export interface RewardEvidence {
  completionRatio?: number;
  foregroundSeconds?: number;
  backgroundOnly?: boolean;
}

export interface RewardEvent {
  id: string;
  activity: RewardActivity;
  /** Video, mission or object this reward is about. Required for watch rewards. */
  contentId?: string;
  occurredAt: ISODate;
  evidence?: RewardEvidence;
}

export type EconomyErrorReason =
  | 'youtube_policy_restricted'
  | 'unknown_activity'
  | 'missing_content'
  | 'passive_playback'
  | 'incomplete_watch'
  | 'insufficient_foreground'
  | 'duplicate_reward'
  | 'daily_cap'
  | 'insufficient_coins'
  | 'duplicate_purchase'
  | 'invalid_amount';

export type RewardResult =
  | {
      ok: true;
      state: EconomyState;
      granted: { xp: number; coins: number };
      activity: RewardActivity;
      key: string;
      /** True when a daily cap clipped the reward. */
      clipped: boolean;
    }
  | {
      ok: false;
      reason: EconomyErrorReason;
      message: string;
      state: EconomyState;
    };

export type SpendResult =
  | { ok: true; state: EconomyState; balance: number }
  | { ok: false; reason: EconomyErrorReason; message: string; state: EconomyState };

const WATCH_ACTIVITIES: RewardActivity[] = [
  'watch_educational',
  'watch_documentary',
  'watch_philosophy',
  'watch_entertainment',
];

const YOUTUBE_RESTRICTED_MESSAGE =
  'Pelas políticas do YouTube, assistir ou interagir com vídeos não gera XP nem moedas. Conclua anotações, mapas mentais, quizzes, ações práticas ou missões pessoais do MIND.';

const YOUTUBE_INTERACTION_ALIASES = new Set<string>([
  'like',
  'share',
  'subscribe',
  'comment',
  'youtube_watch',
  'youtube_like',
  'youtube_share',
  'youtube_subscribe',
  'youtube_comment',
]);

export function isWatchActivity(activity: RewardActivity): boolean {
  return WATCH_ACTIVITIES.includes(activity);
}

export function isYoutubeRestrictedActivity(activity: string): boolean {
  const normalized = activity.trim().toLowerCase();
  return (
    normalized.startsWith('watch_') ||
    normalized.startsWith('youtube_') ||
    YOUTUBE_INTERACTION_ALIASES.has(normalized)
  );
}

function dayKey(iso: ISODate): string {
  return iso.slice(0, 10);
}

/**
 * Rewards are idempotent per activity + content. Watching the same video twice,
 * or writing five notes about it, never pays twice for the same activity.
 */
export function rewardKey(event: RewardEvent): string {
  const scope = event.contentId ?? event.id;
  return `${event.activity}:${scope}`;
}

function fail(reason: EconomyErrorReason, message: string, state: EconomyState): RewardResult {
  return { ok: false, reason, message, state };
}

/**
 * Validate and apply one reward. Pure: returns a new state, never mutates the
 * input. The API persists the new state and the ledger entry atomically.
 */
export function creditReward(
  state: EconomyState,
  event: RewardEvent,
  config: EconomyConfig = DEFAULT_ECONOMY_CONFIG,
): RewardResult {
  if (isWatchActivity(event.activity) || isYoutubeRestrictedActivity(String(event.activity))) {
    return fail('youtube_policy_restricted', YOUTUBE_RESTRICTED_MESSAGE, state);
  }

  const rule = config.rewards[event.activity];
  if (!rule) return fail('unknown_activity', 'Atividade de recompensa desconhecida.', state);

  const key = rewardKey(event);
  if (state.processedKeys.includes(key)) {
    return fail('duplicate_reward', 'Esta recompensa já foi recebida.', state);
  }

  const day = dayKey(event.occurredAt);
  const usage: DailyUsage = state.daily[day] ?? { xp: 0, coins: 0, watchRewards: 0 };

  const xpGranted = Math.max(0, Math.min(rule.xp, config.daily.xpCap - usage.xp));
  const coinsGranted = Math.max(0, Math.min(rule.coins, config.daily.coinCap - usage.coins));

  if (xpGranted === 0 && coinsGranted === 0) {
    return fail('daily_cap', 'Limite diário de XP e moedas atingido. Volte amanhã.', state);
  }

  const nextUsage: DailyUsage = {
    xp: usage.xp + xpGranted,
    coins: usage.coins + coinsGranted,
    watchRewards: usage.watchRewards,
  };

  const next: EconomyState = {
    xp: state.xp + xpGranted,
    coins: state.coins + coinsGranted,
    processedKeys: [...state.processedKeys, key],
    daily: { ...state.daily, [day]: nextUsage },
  };

  return {
    ok: true,
    state: next,
    granted: { xp: xpGranted, coins: coinsGranted },
    activity: event.activity,
    key,
    clipped: xpGranted < rule.xp || coinsGranted < rule.coins,
  };
}

/**
 * Debit coins for a shop purchase. The purchase key makes retries safe: the
 * same purchase can never be charged twice.
 */
export function spendCoins(state: EconomyState, amount: number, purchaseKey: string): SpendResult {
  if (!Number.isInteger(amount) || amount <= 0) {
    return { ok: false, reason: 'invalid_amount', message: 'Valor de compra inválido.', state };
  }
  const key = `purchase:${purchaseKey}`;
  if (state.processedKeys.includes(key)) {
    return { ok: false, reason: 'duplicate_purchase', message: 'Esta compra já foi processada.', state };
  }
  if (state.coins < amount) {
    return { ok: false, reason: 'insufficient_coins', message: 'Moedas insuficientes.', state };
  }
  const next: EconomyState = {
    ...state,
    coins: state.coins - amount,
    processedKeys: [...state.processedKeys, key],
  };
  return { ok: true, state: next, balance: next.coins };
}

export interface GrantInput {
  /** Stable idempotency key, e.g. `mission:<id>` or `signup:<userId>`. */
  key: string;
  xp: number;
  coins: number;
  occurredAt: ISODate;
}

export type GrantResult =
  | { ok: true; state: EconomyState; granted: { xp: number; coins: number } }
  | { ok: false; reason: 'duplicate_reward' | 'invalid_amount'; state: EconomyState };

/**
 * Grants a fixed reward that is not part of the activity table (mission claim,
 * signup bonus, admin correction). Only trusted server code should call it;
 * it is idempotent by key and bypasses daily caps because the source is finite.
 */
export function creditGrant(state: EconomyState, grant: GrantInput): GrantResult {
  const validXp = Number.isInteger(grant.xp) && grant.xp >= 0;
  const validCoins = Number.isInteger(grant.coins) && grant.coins >= 0;
  if (!validXp || !validCoins || (grant.xp === 0 && grant.coins === 0)) {
    return { ok: false, reason: 'invalid_amount', state };
  }
  const key = `grant:${grant.key}`;
  if (state.processedKeys.includes(key)) {
    return { ok: false, reason: 'duplicate_reward', state };
  }
  return {
    ok: true,
    state: {
      ...state,
      xp: state.xp + grant.xp,
      coins: state.coins + grant.coins,
      processedKeys: [...state.processedKeys, key],
    },
    granted: { xp: grant.xp, coins: grant.coins },
  };
}

export interface LevelProgress {
  level: number;
  /** XP inside the current level. */
  xpIntoLevel: number;
  /** XP required to finish the current level. */
  xpForNextLevel: number;
  /** 0..1. */
  progress: number;
  totalXp: number;
}

/** XP needed to go from `level` to `level + 1`. */
export function xpRequiredForLevel(level: number, config: EconomyConfig = DEFAULT_ECONOMY_CONFIG): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return config.level.baseXp + (safeLevel - 1) * config.level.stepXp;
}

export function levelFromXp(totalXp: number, config: EconomyConfig = DEFAULT_ECONOMY_CONFIG): LevelProgress {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let required = xpRequiredForLevel(level, config);
  while (remaining >= required && level < 999) {
    remaining -= required;
    level += 1;
    required = xpRequiredForLevel(level, config);
  }
  return {
    level,
    xpIntoLevel: remaining,
    xpForNextLevel: required,
    progress: required === 0 ? 0 : Math.min(1, remaining / required),
    totalXp: Math.max(0, Math.floor(totalXp)),
  };
}

export interface EvolutionTier {
  minLevel: number;
  title: string;
  stage: number;
  description: string;
}

export const EVOLUTION_TITLES: readonly EvolutionTier[] = [
  { minLevel: 1, title: 'Aprendiz', stage: 1, description: 'Primeiros passos no estudo intencional.' },
  { minLevel: 3, title: 'Explorador', stage: 2, description: 'Mapeia áreas distintas com curiosidade ativa.' },
  { minLevel: 5, title: 'Observador', stage: 2, description: 'Transforma consumo em notas e conexões claras.' },
  { minLevel: 8, title: 'Pesquisador', stage: 3, description: 'Aprofunda conceitos e testa hipóteses com método.' },
  { minLevel: 12, title: 'Estrategista', stage: 4, description: 'Converte conhecimento em decisões e projetos reais.' },
  { minLevel: 16, title: 'Intelectual', stage: 4, description: 'Domina múltiplas áreas com síntese própria.' },
  { minLevel: 22, title: 'Mestre do Conhecimento', stage: 5, description: 'Repertório sólido refletido em prática contínua.' },
] as const;

export function evolutionTierForLevel(level: number): EvolutionTier {
  const safeLevel = Math.max(1, Math.floor(level));
  let current: EvolutionTier = EVOLUTION_TITLES[0]!;
  for (const tier of EVOLUTION_TITLES) {
    if (safeLevel >= tier.minLevel) current = tier;
  }
  return current;
}

export function titleForLevel(level: number): string {
  return evolutionTierForLevel(level).title;
}

export function characterStageForLevel(level: number): number {
  return evolutionTierForLevel(level).stage;
}
