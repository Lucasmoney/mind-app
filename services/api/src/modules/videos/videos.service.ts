import {
  KNOWLEDGE_TREE,
  recommend,
  type ContentBucket,
  type RecommendationMix,
  type RecommendationPreferences,
  type RecommendationSignals,
  type UserPreferences as CorePreferences,
} from '@mind/core';
import type { UserPreferences } from '@prisma/client';
import type { YoutubeProvider } from '../../providers/youtube.js';
import {
  MIND_CATEGORY_SEARCH_TERMS,
  YoutubeApiError,
  resolveCategorySearchTerm,
} from '../../providers/youtube.js';
import { notFound, tooManyRequests, upstreamError } from '../../lib/errors.js';
import type { VideoRepository } from './videos.repository.js';
import { toCoreChannel, toCoreVideo } from './videos.serializers.js';
import type { ChannelVideosQuery, ExploreQuery, ListVideosQuery } from './videos.schemas.js';

export const YOUTUBE_SETUP_REQUIRED = {
  integration: 'youtube',
  envVar: 'YOUTUBE_API_KEY',
  hint: 'Defina YOUTUBE_API_KEY no servidor para habilitar busca e metadados oficiais. Sem a chave, o catálogo demo continua disponível e a reprodução por embed não depende de chave.',
} as const;

const DEFAULT_MIX: RecommendationMix = { knowledge: 65, discovery: 25, entertainment: 10 };
const EMPTY_SIGNALS: RecommendationSignals = { watchedVideoIds: [], savedVideoIds: [], likedVideoIds: [] };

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

function isMindCategory(categoryId?: string): categoryId is string {
  if (!categoryId) return false;
  const normalized = categoryId.trim().toLowerCase();
  return normalized in MIND_CATEGORY_SEARCH_TERMS || KNOWLEDGE_TREE.some((b) => b.id === normalized);
}

export function createVideoService(deps: VideoServiceDeps) {
  const { repository, youtube } = deps;

  function mapYoutubeError(error: unknown): never {
    if (error instanceof YoutubeApiError) {
      if (error.isQuotaExceeded) {
        throw tooManyRequests(
          'Cota diária da YouTube Data API esgotada. A busca volta após a renovação; o restante do MIND continua funcionando.',
          { quotaExceeded: true },
        );
      }
      throw upstreamError(`YouTube Data API: ${error.message}`, { reason: error.reason ?? null });
    }
    throw error;
  }

  async function list(query: ListVideosQuery, _userId?: string) {
    const configured = youtube.isConfigured();
    const effectiveDuration = query.duration ?? query.videoDuration ?? 'any';

    // Only an explicit search/filter hits the Data API: search.list is quota-limited.
    if ((query.q || query.channelId || query.categoryId) && configured) {
      const mindCat = isMindCategory(query.categoryId) ? query.categoryId.trim().toLowerCase() : undefined;
      const numericYoutubeCat =
        query.categoryId && /^\d+$/.test(query.categoryId.trim()) ? query.categoryId.trim() : undefined;
      const searchTerm = resolveCategorySearchTerm(
        numericYoutubeCat && !query.q ? undefined : query.categoryId,
        query.q,
      );

      if (searchTerm || query.channelId) {
        try {
          const result = await youtube.search({
            ...(searchTerm ? { q: searchTerm } : {}),
            ...(query.channelId ? { channelId: query.channelId } : {}),
            order: query.order,
            videoDuration: effectiveDuration,
            ...(query.publishedAfter ? { publishedAfter: query.publishedAfter } : {}),
            ...(query.pageToken ? { pageToken: query.pageToken } : {}),
            ...(query.relevanceLanguage ? { relevanceLanguage: query.relevanceLanguage } : {}),
            ...(numericYoutubeCat ? { videoCategoryId: numericYoutubeCat } : {}),
            maxResults: query.limit,
          });
          const rows = [];
          for (const meta of result.items) {
            rows.push(await repository.upsertFromYoutube(meta, mindCat ? [mindCat] : []));
          }
          return {
            items: rows.map((row) => toCoreVideo(row)),
            source: 'youtube' as const,
            searchEnabled: true,
            setupRequired: null,
            quotaExceeded: false,
            total: result.totalResults,
            nextPageToken: result.nextPageToken,
            pageToken: query.pageToken ?? null,
          };
        } catch (error) {
          mapYoutubeError(error);
        }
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
        OR: [{ channelId: query.channelId }, { channel: { youtubeId: query.channelId } }],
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
      quotaExceeded: false,
      total,
      nextOffset,
      nextPageToken: null,
      pageToken: null,
    };
  }

  async function channelVideos(channelId: string, query: ChannelVideosQuery, _userId?: string) {
    const configured = youtube.isConfigured();
    const localChannel = await repository.findChannelById(channelId);
    const youtubeChannelId = localChannel?.youtubeId ?? (!localChannel && configured ? channelId : undefined);
    const effectiveDuration = query.duration ?? query.videoDuration ?? 'any';

    if (configured && youtubeChannelId) {
      try {
        const [channels, searchResult] = await Promise.all([
          youtube.getChannels([youtubeChannelId]),
          youtube.search({
            channelId: youtubeChannelId,
            ...(query.q ? { q: query.q } : {}),
            order: query.order,
            videoDuration: effectiveDuration,
            ...(query.publishedAfter ? { publishedAfter: query.publishedAfter } : {}),
            ...(query.pageToken ? { pageToken: query.pageToken } : {}),
            maxResults: query.limit,
          }),
        ]);

        const channelMeta = channels[0];
        const channelRow = channelMeta ? await repository.upsertChannelFromYoutube(channelMeta) : localChannel;
        if (!channelRow) throw notFound('Canal');

        const videoRows = [];
        for (const meta of searchResult.items) {
          videoRows.push(await repository.upsertFromYoutube(meta));
        }

        return {
          channel: toCoreChannel(channelRow),
          items: videoRows.map((row) => toCoreVideo(row)),
          source: 'youtube' as const,
          searchEnabled: true,
          setupRequired: null,
          quotaExceeded: false,
          total: searchResult.totalResults,
          nextPageToken: searchResult.nextPageToken,
          pageToken: query.pageToken ?? null,
        };
      } catch (error) {
        if (error instanceof YoutubeApiError && error.isQuotaExceeded && localChannel) {
          const where: Record<string, unknown> = {
            channelId: localChannel.id,
            ...(query.q
              ? {
                  OR: [
                    { title: { contains: query.q, mode: 'insensitive' } },
                    { description: { contains: query.q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          };
          const [rows, total] = await Promise.all([
            repository.findMany({ where, skip: query.offset, take: query.limit }),
            repository.count(where),
          ]);
          const nextOffset = query.offset + rows.length < total ? query.offset + rows.length : null;
          return {
            channel: toCoreChannel(localChannel),
            items: rows.map((row) => toCoreVideo(row)),
            source: 'catalog' as const,
            searchEnabled: true,
            setupRequired: null,
            quotaExceeded: true,
            total,
            nextOffset,
            nextPageToken: null,
            pageToken: null,
          };
        }
        mapYoutubeError(error);
      }
    }

    if (!localChannel) throw notFound('Canal');
    const where: Record<string, unknown> = {
      channelId: localChannel.id,
      ...(configured ? {} : { isDemo: true }),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      repository.findMany({ where, skip: query.offset, take: query.limit }),
      repository.count(where),
    ]);
    const nextOffset = query.offset + rows.length < total ? query.offset + rows.length : null;

    return {
      channel: toCoreChannel(localChannel),
      items: rows.map((row) => toCoreVideo(row)),
      source: configured ? ('catalog' as const) : ('demo' as const),
      searchEnabled: configured,
      setupRequired: configured ? null : YOUTUBE_SETUP_REQUIRED,
      quotaExceeded: false,
      total,
      nextOffset,
      nextPageToken: null,
      pageToken: null,
    };
  }

  async function explore(userId: string | undefined, query: ExploreQuery) {
    const configured = youtube.isConfigured();
    const [prefs, signals] = userId
      ? await Promise.all([repository.findPreferences(userId), repository.findSignals(userId)])
      : [null, EMPTY_SIGNALS];
    const recPrefs = toRecommendationPreferences(prefs);

    const categories = KNOWLEDGE_TREE.filter((branch) => !recPrefs.hiddenCategoryIds.includes(branch.id)).map(
      (branch) => ({
        id: branch.id,
        label: branch.label,
        description: branch.description,
      }),
    );

    if (query.categoryId && recPrefs.hiddenCategoryIds.includes(query.categoryId)) {
      return {
        items: [],
        categories,
        reasons: [],
        source: configured ? ('catalog' as const) : ('demo' as const),
        searchEnabled: configured,
        setupRequired: configured ? null : YOUTUBE_SETUP_REQUIRED,
        quotaExceeded: false,
        nextPageToken: null,
        hasMore: false,
      };
    }

    const baseWhere: Record<string, unknown> = {
      ...(configured ? {} : { isDemo: true }),
      ...(query.categoryId ? { categoryIds: { has: query.categoryId } } : {}),
    };
    const candidates = await repository.listForRecommendation(200, baseWhere);
    let usedYoutube = false;
    let quotaExceeded = false;

    if (configured && candidates.length < query.limit) {
      const targetCategory =
        query.categoryId ??
        recPrefs.favoriteCategoryIds.find((id) => !recPrefs.hiddenCategoryIds.includes(id)) ??
        categories[0]?.id ??
        'philosophy';
      const searchTerm = resolveCategorySearchTerm(targetCategory);
      if (searchTerm) {
        try {
          const result = await youtube.search({
            q: searchTerm,
            order: 'relevance',
            videoDuration: 'medium',
            maxResults: Math.min(12, query.limit),
          });
          const seenIds = new Set(candidates.map((row) => row.id));
          for (const meta of result.items) {
            const upserted = await repository.upsertFromYoutube(
              meta,
              isMindCategory(targetCategory) ? [targetCategory] : [],
            );
            if (!seenIds.has(upserted.id)) {
              candidates.push(upserted);
              seenIds.add(upserted.id);
            }
          }
          usedYoutube = result.items.length > 0;
        } catch (error) {
          if (error instanceof YoutubeApiError && error.isQuotaExceeded) {
            quotaExceeded = true;
          } else {
            mapYoutubeError(error);
          }
        }
      }
    }

    const curated = recommend(
      candidates.map((row) => toCoreVideo(row)),
      recPrefs,
      signals,
      query.limit,
    );

    return {
      items: curated.map((entry) => entry.video),
      categories,
      reasons: curated.map((entry) => ({
        videoId: entry.video.id,
        bucket: entry.bucket,
        reasons: entry.reasons,
      })),
      source: usedYoutube ? ('youtube' as const) : configured ? ('catalog' as const) : ('demo' as const),
      searchEnabled: configured,
      setupRequired: configured ? null : YOUTUBE_SETUP_REQUIRED,
      quotaExceeded,
      nextPageToken: null,
      hasMore: false,
    };
  }

  async function getById(id: string) {
    const video = await repository.findById(id);
    if (video) return toCoreVideo(video);

    if (youtube.isConfigured()) {
      try {
        const [meta] = await youtube.getVideos([id]);
        if (meta) {
          const saved = await repository.upsertFromYoutube(meta);
          return toCoreVideo(saved);
        }
      } catch (error) {
        mapYoutubeError(error);
      }
    }

    throw notFound('Vídeo');
  }

  async function recommended(userId: string, limit: number) {
    const [prefs, signals, rows] = await Promise.all([
      repository.findPreferences(userId),
      repository.findSignals(userId),
      repository.listForRecommendation(200),
    ]);
    return recommend(rows.map((row) => toCoreVideo(row)), toRecommendationPreferences(prefs), signals, limit);
  }

  return { list, channelVideos, explore, getById, recommended };
}

export type VideoService = ReturnType<typeof createVideoService>;
