import type { ContentBucket, RecommendationMix, Video } from './types';

/**
 * Recommendation engine.
 *
 * Not a maximizer of watch time. It respects an explicit content mix, hides
 * what the person asked to hide, down-ranks clickbait and returns a bounded
 * list. No infinite feed, no autoplay signal, no engagement loop.
 */

export interface RecommendationPreferences {
  favoriteCategoryIds: string[];
  hiddenCategoryIds: string[];
  hiddenChannelIds: string[];
  trustedChannelIds: string[];
  blockedKeywords: string[];
  hideShorts: boolean;
  hideKids: boolean;
  prioritizeEducational: boolean;
  reduceEntertainment: boolean;
  mix: RecommendationMix;
  minDurationSeconds?: number;
  maxDurationSeconds?: number;
}

export interface RecommendationSignals {
  watchedVideoIds: string[];
  likedVideoIds: string[];
  savedVideoIds: string[];
}

export interface ScoredRecommendation {
  video: Video;
  bucket: ContentBucket;
  score: number;
  reasons: string[];
}

const ENTERTAINMENT_KINDS = new Set(['entertainment', 'gameplay', 'music']);

export function contentBucket(video: Video): ContentBucket {
  return ENTERTAINMENT_KINDS.has(video.kind) ? 'entertainment' : 'knowledge';
}

function normalizeMix(mix: RecommendationMix): RecommendationMix {
  const clamp = (value: number) => Math.max(0, Number.isFinite(value) ? value : 0);
  const knowledge = clamp(mix.knowledge);
  const discovery = clamp(mix.discovery);
  const entertainment = clamp(mix.entertainment);
  const total = knowledge + discovery + entertainment;
  if (total <= 0) return { knowledge: 65, discovery: 25, entertainment: 10 };
  return {
    knowledge: (knowledge / total) * 100,
    discovery: (discovery / total) * 100,
    entertainment: (entertainment / total) * 100,
  };
}

function effectiveMix(prefs: RecommendationPreferences): RecommendationMix {
  let mix = normalizeMix(prefs.mix);
  if (prefs.prioritizeEducational) {
    mix = normalizeMix({
      knowledge: mix.knowledge + 10,
      discovery: mix.discovery,
      entertainment: mix.entertainment - 10,
    });
  }
  if (prefs.reduceEntertainment) {
    mix = normalizeMix({
      knowledge: mix.knowledge + 5,
      discovery: mix.discovery,
      entertainment: mix.entertainment * 0.5,
    });
  }
  return mix;
}

/** Largest-remainder allocation so quotas always sum to `limit`. */
export function allocateQuotas(mix: RecommendationMix, limit: number): Record<ContentBucket, number> {
  const normalized = normalizeMix(mix);
  const raw: Record<ContentBucket, number> = {
    knowledge: (normalized.knowledge / 100) * limit,
    discovery: (normalized.discovery / 100) * limit,
    entertainment: (normalized.entertainment / 100) * limit,
  };
  const quotas: Record<ContentBucket, number> = {
    knowledge: Math.floor(raw.knowledge),
    discovery: Math.floor(raw.discovery),
    entertainment: Math.floor(raw.entertainment),
  };
  let remaining = limit - (quotas.knowledge + quotas.discovery + quotas.entertainment);
  const order: ContentBucket[] = ['knowledge', 'discovery', 'entertainment'];
  while (remaining > 0) {
    const next = [...order].sort((a, b) => (raw[b] % 1) - (raw[a] % 1))[0];
    if (!next) break;
    quotas[next] += 1;
    raw[next] -= 1;
    remaining -= 1;
  }
  return quotas;
}

function stableJitter(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return (hash % 1000) / 10000;
}

export function scoreVideo(
  video: Video,
  prefs: RecommendationPreferences,
  signals: RecommendationSignals,
): { score: number; reasons: string[] } | null {
  if (prefs.hiddenCategoryIds.some((id) => video.categoryIds.includes(id))) return null;
  if (prefs.hiddenChannelIds.includes(video.channelId)) return null;
  if (prefs.hideShorts && video.isShort) return null;
  if (prefs.hideKids && video.isKids) return null;
  const haystack = `${video.title} ${video.description}`.toLocaleLowerCase();
  if (prefs.blockedKeywords.some((word) => word.trim() && haystack.includes(word.trim().toLocaleLowerCase()))) {
    return null;
  }
  if (prefs.minDurationSeconds !== undefined && video.durationSeconds < prefs.minDurationSeconds) return null;
  if (prefs.maxDurationSeconds !== undefined && video.durationSeconds > prefs.maxDurationSeconds) return null;

  let score = 1;
  const reasons: string[] = [];

  const favorite = video.categoryIds.some((id) => prefs.favoriteCategoryIds.includes(id));
  if (favorite) {
    score += 2.5;
    reasons.push('categoria favorita');
  }

  if (prefs.trustedChannelIds.includes(video.channelId)) {
    score += 2;
    reasons.push('canal escolhido');
  }

  if (signals.likedVideoIds.includes(video.id)) {
    score += 0.8;
    reasons.push('você gostou');
  }
  if (signals.savedVideoIds.includes(video.id)) {
    score += 0.6;
    reasons.push('salvo na biblioteca');
  }
  if (signals.watchedVideoIds.includes(video.id)) {
    score -= 1.5;
    reasons.push('já assistido');
  }

  score -= video.clickbaitScore * 3;
  if (video.clickbaitScore > 0.6) reasons.push('título sensacionalista');

  if (video.isShort) score -= 0.4;
  if (video.isKids) score -= 0.2;

  if (prefs.reduceEntertainment && ENTERTAINMENT_KINDS.has(video.kind)) {
    score -= 2;
    reasons.push('entretenimento reduzido');
  }

  if (!favorite) {
    score += 0.7;
    reasons.push('assunto novo');
  }

  score += stableJitter(video.id);

  return { score, reasons };
}

interface Candidate {
  video: Video;
  score: number;
  reasons: string[];
  bucket: ContentBucket;
}

function diversify(candidates: Candidate[], max: number): Candidate[] {
  const byCategory = new Map<string, number>();
  const chosen: Candidate[] = [];
  const deferred: Candidate[] = [];
  for (const candidate of candidates) {
    const category = candidate.video.categoryIds[0] ?? 'unknown';
    const count = byCategory.get(category) ?? 0;
    if (count >= 2) {
      deferred.push(candidate);
      continue;
    }
    byCategory.set(category, count + 1);
    chosen.push(candidate);
    if (chosen.length >= max) return chosen;
  }
  for (const candidate of deferred) {
    chosen.push(candidate);
    if (chosen.length >= max) break;
  }
  return chosen;
}

export function recommend(
  videos: readonly Video[],
  prefs: RecommendationPreferences,
  signals: RecommendationSignals,
  limit = 8,
): ScoredRecommendation[] {
  const safeLimit = Math.max(0, Math.min(20, Math.floor(limit)));
  if (safeLimit === 0) return [];

  const scored: Candidate[] = [];
  const seen = new Set<string>();
  for (const video of videos) {
    if (seen.has(video.id)) continue;
    seen.add(video.id);
    const result = scoreVideo(video, prefs, signals);
    if (!result) continue;
    scored.push({ video, score: result.score, reasons: result.reasons, bucket: contentBucket(video) });
  }

  const quotas = allocateQuotas(effectiveMix(prefs), safeLimit);

  const knowledgePool = scored
    .filter((item) => item.bucket === 'knowledge')
    .sort((a, b) => b.score - a.score);
  const entertainmentPool = scored
    .filter((item) => item.bucket === 'entertainment')
    .sort((a, b) => b.score - a.score);

  // "Discovery" is a role, not a genre: new subjects inside the knowledge pool.
  const discoveryPool = knowledgePool.filter((item) =>
    item.video.categoryIds.every((id) => !prefs.favoriteCategoryIds.includes(id)),
  );
  const coreKnowledge = knowledgePool.filter((item) => !discoveryPool.includes(item));

  const pickFrom = (pool: Candidate[], count: number, exclude: Set<string>): Candidate[] => {
    const available = pool.filter((item) => !exclude.has(item.video.id));
    const picked = diversify(available, count);
    for (const item of picked) exclude.add(item.video.id);
    return picked;
  };

  const used = new Set<string>();
  const result: Candidate[] = [];
  result.push(...pickFrom(coreKnowledge, quotas.knowledge, used));
  result.push(...pickFrom(discoveryPool, quotas.discovery, used));
  result.push(...pickFrom(entertainmentPool, quotas.entertainment, used));

  // If a bucket is short, fill with the best remaining items rather than
  // returning fewer than asked.
  if (result.length < safeLimit) {
    const rest = [...scored].sort((a, b) => b.score - a.score);
    result.push(...pickFrom(rest, safeLimit - result.length, used));
  }

  return result
    .sort((a, b) => b.score - a.score)
    .map((item) => ({ video: item.video, bucket: item.bucket, score: item.score, reasons: item.reasons }));
}
