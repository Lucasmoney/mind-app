import type { ContentBucket, RecommendationMix, RecommendationPreferences, UserPreferences as CorePreferences } from '@mind/core';
import { recommend } from '@mind/core';
import type { UserPreferences } from '@prisma/client';
import type { YoutubeProvider } from '../../providers/youtube.js';
import { YoutubeApiError } from '../../providers/youtube.js';
import { notFound, tooManyRequests, upstreamError } from '../../lib/errors.js';
import type { VideoRepository } from './videos.repository.js';
import { toCoreVideo } from './videos.serializers.js';
import type { ListVideosQuery } from './videos.schemas.js';

export const YOUTUBE_SETUP_REQUIRED = {
  integration: 'youtube',
  envVar: 'YOUTUBE_API_KEY',
  hint: 'Defina YOUTUBE_API_KEY no servidor para habilitar busca e metadados oficiais. Sem a chave, o catálogo demo continua disponível e a reprodução por embed não depende de chave.',
} as const;

const DEFAULT_MIX: RecommendationMix = { knowledge: 65, discovery: 25, entertainment: 10 };

export function toRecommendationPreferences(prefs: UserPreferences | null): RecommendationPreferences {
  if (!prefs) {
    return {
      favoriteCategoryIds: [],
      hiddenCategoryIds: [],
      hiddenChannelIds: [],
      trustedChannelIds: [],
      blockedKeywords: [],
      hideShorts: false,
      hideKids: true,
      prioritizeEducational: true,
      reduceEntertainment: false,
      mix: DEFAULT_MIX,
    };
  }
  const mix = prefs.mix as Partial<RecommendationMix> | null;
  return {
    favoriteCategoryIds: prefs.favoriteCategoryIds,
    hiddenCategoryIds: prefs.hiddenCategoryIds,
    hiddenChannelIds: prefs.hiddenChannelIds,
    trustedChannelIds: prefs.trustedChannelIds,
    blockedKeywords: prefs.blockedKeywords,
    hideShorts: prefs.hideShorts,
    hideKids: prefs.hideKids,
    prioritizeEducational: prefs.prioritizeEducational,
    reduceEntertainment: prefs.reduceEntertainment,
    mix: {
      knowledge: typeof mix?.knowledge === 'number' ? mix.knowledge : DEFAULT_MIX.knowledge,
      discovery: typeof mix?.discovery === 'number' ? mix.discovery : DEFAULT_MIX.discovery,
      entertainment: typeof mix?.entertainment === 'number' ? mix.entertainment : DEFAULT_MIX.entertainment,
    },
  };
}

/** Kept for the /me/preferences response shape. */
export type PreferencesForRecommendation = CorePreferences | RecommendationPreferences;
export type Bucket = ContentBucket;

export interface VideoServiceDeps {
  repository: VideoRepository;
  youtube: YoutubeProvider;
}

export function createVideoService(deps: VideoServiceDeps) {
  const { repository, youtube } = deps;

  async function list(query: ListVideosQuery) {
    const configured = youtube.isConfigured();

    // Only an explicit search hits the Data API: search.list is quota-limited.
    if ((query.q || query.channelId) && configured) {
      try {
        const result = await youtube.search({
          ...(query.q ? { q: query.q } : {}),
          ...(query.channelId ? { channelId: query.channelId } : {}),
          order: query.order,
          videoDuration: query.videoDuration,
          ...(query.publishedAfter ? { publishedAfter: query.publishedAfter } : {}),
          ...(query.pageToken ? { pageToken: query.pageToken } : {}),
          ...(query.relevanceLanguage ? { relevanceLanguage: query.relevanceLanguage } : {}),
          maxResults: query.limit,
        });
        const rows = [];
        for (const meta of result.items) rows.push(await repository.upsertFromYoutube(meta));
        return {
          items: rows.map((row) => toCoreVideo(row)),
          source: 'youtube' as const,
          searchEnabled: true,
          setupRequired: null,
          total: result.totalResults,
          nextPageToken: result.nextPageToken,
          pageToken: query.pageToken ?? null,
        };
      } catch (error) {
        if (error instanceof YoutubeApiError) {
          if (error.isQuotaExceeded) {
            throw tooManyRequests(
              'Cota diária da YouTube Data API esgotada. A busca volta após a renovação; o restante do MIND continua funcionando.',
            );
          }
          throw upstreamError(`YouTube Data API: ${error.message}`, { reason: error.reason ?? null });
        }
        throw error;
      }
    }

    const and: Record<string, unknown>[] = [];
    if (query.q) {
      and.push({
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { description: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }
    if (query.channelId) {
      and.push({
        OR: [
          { channelId: query.channelId },
          { channel: { youtubeId: query.channelId } },
        ],
      });
    }
    const where: Record<string, unknown> = {
      ...(configured ? {} : { isDemo: true }),
      ...(query.categoryId ? { categoryIds: { has: query.categoryId } } : {}),
      ...(and.length > 0 ? { AND: and } : {}),
    };

    const [rows, total] = await Promise.all([
      repository.findMany({ where, skip: query.offset, take: query.limit }),
      repository.count(where),
    ]);
    const nextOffset = query.offset + rows.length < total ? query.offset + rows.length : null;

    return {
      items: rows.map((row) => toCoreVideo(row)),
      source: configured ? ('catalog' as const) : ('demo' as const),
      searchEnabled: configured,
      setupRequired: configured ? null : YOUTUBE_SETUP_REQUIRED,
      total,
      nextOffset,
      nextPageToken: null,
      pageToken: null,
    };
  }

  async function getById(id: string) {
    const video = await repository.findById(id);
    if (!video) throw notFound('Vídeo');
    return toCoreVideo(video);
  }

  async function recommended(userId: string, limit: number) {
    const [prefs, signals, rows] = await Promise.all([
      repository.findPreferences(userId),
      repository.findSignals(userId),
      repository.listForRecommendation(200),
    ]);
    return recommend(rows.map((row) => toCoreVideo(row)), toRecommendationPreferences(prefs), signals, limit);
  }

  return { list, getById, recommended };
}

export type VideoService = ReturnType<typeof createVideoService>;
