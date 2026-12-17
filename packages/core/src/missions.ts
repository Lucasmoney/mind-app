import type { Mission, MissionEvent, MissionKind, MissionMetric } from './types';

/**
 * Mission engine.
 *
 * Deliberately absent: streaks, loss of progress, "come back or lose X".
 * Missions rotate on a schedule, unfinished ones simply expire, and nothing is
 * subtracted from the person.
 */

export interface MissionTemplate {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  xpReward: number;
  coinReward: number;
}

export const DAILY_TEMPLATES: readonly MissionTemplate[] = [
  {
    id: 'learn-concept',
    title: 'Aprender um conceito novo',
    description: 'Assista a um vídeo educativo e registre o conceito principal.',
    metric: 'watch_educational',
    target: 1,
    xpReward: 20,
    coinReward: 10,
  },
  {
    id: 'write-note',
    title: 'Criar uma anotação',
    description: 'Escreva com suas palavras o que aprendeu.',
    metric: 'note',
    target: 1,
    xpReward: 15,
    coinReward: 5,
  },
  {
    id: 'explore-category',
    title: 'Explorar um assunto diferente',
    description: 'Abra uma categoria que você ainda não visitou hoje.',
    metric: 'explore_category',
    target: 1,
    xpReward: 10,
    coinReward: 5,
  },
  {
    id: 'answer-quiz',
    title: 'Responder a um quiz',
    description: 'Verifique o que realmente ficou do vídeo.',
    metric: 'quiz',
    target: 1,
    xpReward: 15,
    coinReward: 5,
  },
  {
    id: 'apply-learning',
    title: 'Aplicar algo aprendido',
    description: 'Transforme uma ideia em uma ação pequena e real.',
    metric: 'apply',
    target: 1,
    xpReward: 40,
    coinReward: 20,
  },
];

export const WEEKLY_TEMPLATES: readonly MissionTemplate[] = [
  {
    id: 'three-categories',
    title: 'Estudar três categorias diferentes',
    description: 'Variedade importa mais que volume.',
    metric: 'explore_category',
    target: 3,
    xpReward: 45,
    coinReward: 20,
  },
  {
    id: 'watch-documentary',
    title: 'Assistir a um documentário',
    description: 'Um tema longo, com atenção.',
    metric: 'watch_documentary',
    target: 1,
    xpReward: 40,
    coinReward: 15,
  },
  {
    id: 'build-mindmap',
    title: 'Criar um mapa mental',
    description: 'Conecte ideias em vez de decorar.',
    metric: 'mindmap',
    target: 1,
    xpReward: 30,
    coinReward: 12,
  },
  {
    id: 'complex-concept',
    title: 'Aprender um conceito complexo',
    description: 'Escolha algo difícil e explique com suas palavras.',
    metric: 'concept',
    target: 1,
    xpReward: 40,
    coinReward: 18,
  },
  {
    id: 'small-project',
    title: 'Desenvolver um pequeno projeto',
    description: 'Use o conhecimento fora da tela.',
    metric: 'project',
    target: 1,
    xpReward: 60,
    coinReward: 30,
  },
  {
    id: 'apply-in-life',
    title: 'Aplicar um conhecimento no cotidiano',
    description: 'Uma conversa, uma decisão, um hábito.',
    metric: 'apply',
    target: 2,
    xpReward: 50,
    coinReward: 25,
  },
];

export interface ChallengeDefinition extends MissionTemplate {
  theme: string;
  kind: 'challenge';
}

export const CHALLENGES: readonly ChallengeDefinition[] = [
  {
    id: 'knowledge-explorer',
    title: 'Explorador do conhecimento',
    description: 'Passeie por cinco áreas diferentes em uma semana.',
    metric: 'explore_category',
    target: 5,
    xpReward: 80,
    coinReward: 40,
    theme: 'Descoberta',
    kind: 'challenge',
  },
  {
    id: 'philosophy-week',
    title: 'Semana da filosofia',
    description: 'Assista a três conteúdos de filosofia e escreva uma reflexão.',
    metric: 'watch_educational',
    target: 3,
    xpReward: 70,
    coinReward: 30,
    theme: 'Filosofia',
    kind: 'challenge',
  },
  {
    id: 'science-journey',
    title: 'Jornada científica',
    description: 'Um documentário, um quiz e um conceito salvo.',
    metric: 'any_learning',
    target: 3,
    xpReward: 70,
    coinReward: 30,
    theme: 'Ciência',
    kind: 'challenge',
  },
  {
    id: 'communication-challenge',
    title: 'Desafio da comunicação',
    description: 'Aplique uma técnica de comunicação em uma conversa real.',
    metric: 'apply',
    target: 2,
    xpReward: 80,
    coinReward: 35,
    theme: 'Comunicação',
    kind: 'challenge',
  },
  {
    id: 'mind-investigator',
    title: 'Investigador da mente humana',
    description: 'Estude psicologia, crie um mapa mental e responda a um quiz.',
    metric: 'any_learning',
    target: 3,
    xpReward: 80,
    coinReward: 35,
    theme: 'Psicologia',
    kind: 'challenge',
  },
];

/* -------------------------------------------------------------------------- */
/* Deterministic generation                                                   */
/* -------------------------------------------------------------------------- */

export function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickDistinct<T>(items: readonly T[], count: number, random: () => number): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) {
    const index = Math.floor(random() * pool.length);
    const [item] = pool.splice(index, 1);
    if (item !== undefined) picked.push(item);
  }
  return picked;
}

export interface MissionGenerationOptions {
  userId: string;
  /** YYYY-MM-DD for daily, YYYY-Www for weekly. */
  periodKey: string;
  now: string;
  count?: number;
}

function materialize(
  template: MissionTemplate,
  kind: MissionKind,
  periodKey: string,
  now: string,
  expiresAt: string,
): Mission {
  return {
    id: `mission-${kind}-${periodKey}-${template.id}`,
    title: template.title,
    description: template.description,
    kind,
    metric: template.metric,
    target: template.target,
    progress: 0,
    xpReward: template.xpReward,
    coinReward: template.coinReward,
    expiresAt,
    createdAt: now,
    progressContexts: [],
  };
}

function endOfDay(periodKey: string): string {
  return `${periodKey}T23:59:59.999Z`;
}

function endOfWeek(periodKey: string): string {
  // periodKey is YYYY-Www; expiry is simply 7 days after generation in the API.
  // Here we keep it deterministic by anchoring to the ISO week's Sunday.
  const [yearPart, weekPart] = periodKey.split('-W');
  const year = Number(yearPart);
  const week = Number(weekPart);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dayOfWeek = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - dayOfWeek + 1 + (week - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return `${sunday.toISOString().slice(0, 10)}T23:59:59.999Z`;
}

export function generateDailyMissions(options: MissionGenerationOptions): Mission[] {
  const count = options.count ?? 4;
  const random = mulberry32(hashSeed(`${options.userId}:${options.periodKey}:daily`));
  return pickDistinct(DAILY_TEMPLATES, count, random).map((template) =>
    materialize(template, 'daily', options.periodKey, options.now, endOfDay(options.periodKey)),
  );
}

export function generateWeeklyMissions(options: MissionGenerationOptions): Mission[] {
  const count = options.count ?? 3;
  const random = mulberry32(hashSeed(`${options.userId}:${options.periodKey}:weekly`));
  return pickDistinct(WEEKLY_TEMPLATES, count, random).map((template) =>
    materialize(template, 'weekly', options.periodKey, options.now, endOfWeek(options.periodKey)),
  );
}

/* -------------------------------------------------------------------------- */
/* Progress                                                                   */
/* -------------------------------------------------------------------------- */

export interface MissionAdvanceResult {
  mission: Mission;
  /** True only on the transition to completed, so rewards pay exactly once. */
  completedNow: boolean;
}

/**
 * Advance a mission from a real event. Distinct-category missions only count a
 * category once, so replaying the same category cannot finish them.
 */
export function advanceMission(mission: Mission, event: MissionEvent): MissionAdvanceResult {
  if (mission.completedAt) return { mission, completedNow: false };
  if (event.amount <= 0) return { mission, completedNow: false };

  const matches = mission.metric === event.metric || mission.metric === 'any_learning';
  if (!matches) return { mission, completedNow: false };

  const countsDistinct = mission.metric === 'explore_category';
  const contexts = mission.progressContexts ?? [];
  if (countsDistinct && event.categoryId && contexts.includes(event.categoryId)) {
    return { mission, completedNow: false };
  }

  const increment = countsDistinct ? (event.categoryId ? 1 : 0) : event.amount;
  if (increment <= 0) return { mission, completedNow: false };

  const progress = Math.min(mission.target, mission.progress + increment);
  const completedNow = progress >= mission.target && !mission.completedAt;
  const next: Mission = {
    ...mission,
    progress,
    progressContexts:
      countsDistinct && event.categoryId ? [...contexts, event.categoryId] : mission.progressContexts,
    completedAt: completedNow ? event.occurredAt : mission.completedAt,
  };

  return { mission: next, completedNow };
}

export function missionProgress(mission: Mission): number {
  if (mission.target <= 0) return 1;
  return Math.min(1, mission.progress / mission.target);
}

/**
 * A mission never punishes the person. Expired missions are simply archived;
 * this helper tells the UI how to present them honestly.
 */
export function missionState(
  mission: Mission,
  now: string,
): 'active' | 'completed' | 'claimed' | 'expired' {
  if (mission.claimedAt) return 'claimed';
  if (mission.completedAt) return 'completed';
  if (mission.expiresAt && mission.expiresAt < now) return 'expired';
  return 'active';
}
