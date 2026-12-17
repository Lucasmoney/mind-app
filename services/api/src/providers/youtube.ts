/**
 * YouTube Data API v3 gateway (official API only).
 *
 * Rules encoded here:
 * - no download, scraping or ad removal: playback is the official embed;
 * - `search.list` is quota-limited (100 calls/day default), so callers use
 *   explicit searches with bounded LRU+TTL cache (10 min for search, 6h for metadata);
 * - without YOUTUBE_API_KEY the provider reports `isConfigured() === false` and
 *   the API answers with the demo catalog + an explicit setup hint.
 */

const YOUTUBE_API_BASE = 'https://youtube.googleapis.com/youtube/v3';

export const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
export const METADATA_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const DEFAULT_MAX_CACHE_ENTRIES = 200;

export type YoutubeSearchOrder = 'relevance' | 'date' | 'viewCount';
export type YoutubeVideoDuration = 'any' | 'short' | 'medium' | 'long';

export interface YoutubeVideoMetadata {
  youtubeId: string;
  title: string;
  description: string;
  channelYoutubeId: string;
  channelName: string;
  thumbnailUrl?: string;
  publishedAt: string;
  durationSeconds: number;
  viewCount?: number;
  likeCount?: number;
  youtubeCategoryId?: string;
  isShort: boolean;
  embeddable: boolean;
}

export interface YoutubeChannelMetadata {
  youtubeId: string;
  name: string;
  handle?: string;
  description?: string;
  avatarUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
}

export interface YoutubeSearchOptions {
  q?: string;
  channelId?: string;
  order?: YoutubeSearchOrder;
  videoDuration?: YoutubeVideoDuration;
  publishedAfter?: string;
  pageToken?: string;
  maxResults?: number;
  relevanceLanguage?: string;
  videoCategoryId?: string;
}

export interface YoutubeSearchResult {
  items: YoutubeVideoMetadata[];
  nextPageToken: string | null;
  totalResults: number;
  cached: boolean;
}

export class YoutubeApiError extends Error {
  readonly statusCode: number;
  readonly reason?: string;

  constructor(message: string, statusCode: number, reason?: string) {
    super(message);
    this.name = 'YoutubeApiError';
    this.statusCode = statusCode;
    if (reason) this.reason = reason;
  }

  get isQuotaExceeded(): boolean {
    return this.reason === 'quota_exceeded' || this.statusCode === 429;
  }
}

interface YoutubeThumbnailSet {
  default?: { url?: string };
  medium?: { url?: string };
  high?: { url?: string };
}

interface YoutubeErrorBody {
  error?: { message?: string; errors?: { reason?: string }[] };
}

interface SearchListResponse {
  nextPageToken?: string;
  pageInfo?: { totalResults?: number; resultsPerPage?: number };
  items?: { id?: { videoId?: string }; snippet?: Record<string, unknown> }[];
}

interface VideosListResponse {
  items?: {
    id?: string;
    snippet?: {
      title?: string;
      description?: string;
      channelId?: string;
      channelTitle?: string;
      publishedAt?: string;
      categoryId?: string;
      thumbnails?: YoutubeThumbnailSet;
    };
    contentDetails?: { duration?: string };
    statistics?: { viewCount?: string; likeCount?: string };
    status?: { embeddable?: boolean };
  }[];
}

interface ChannelsListResponse {
  items?: {
    id?: string;
    snippet?: {
      title?: string;
      customUrl?: string;
      description?: string;
      thumbnails?: YoutubeThumbnailSet;
    };
    statistics?: {
      subscriberCount?: string;
      videoCount?: string;
      hiddenSubscriberCount?: boolean;
    };
  }[];
}

/** Bounded LRU cache with per-entry TTL so metadata never grows unbounded. */
export class LruTtlCache<T> {
  private readonly store = new Map<string, { value: T; expiresAt: number }>();
  private readonly maxEntries: number;
  private readonly now: () => number;

  constructor(maxEntries = DEFAULT_MAX_CACHE_ENTRIES, now: () => number = () => Date.now()) {
    this.maxEntries = Math.max(1, maxEntries);
    this.now = now;
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: this.now() + ttlMs });
  }

  get size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }
}

export function pickThumbnailUrl(thumbnails?: YoutubeThumbnailSet): string | undefined {
  return thumbnails?.high?.url ?? thumbnails?.medium?.url ?? thumbnails?.default?.url;
}

/** PT1H2M3S → seconds. */
export function parseIsoDuration(value: string): number {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value);
  if (!match) return 0;
  const [, days = '0', hours = '0', minutes = '0', seconds = '0'] = match;
  return Number(days) * 86_400 + Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

/** Title-based clickbait heuristic. It only ever down-ranks; it never hides. */
export function clickbaitScore(title: string): number {
  const words = title.split(/\s+/).filter(Boolean);
  const upperWords = words.filter((word) => word.length > 2 && word === word.toUpperCase() && /[A-ZÀ-Ú]/.test(word));
  const exclamations = (title.match(/!/g) ?? []).length;
  const ratio = words.length === 0 ? 0 : upperWords.length / words.length;
  return Math.max(0, Math.min(1, ratio * 0.6 + exclamations * 0.15));
}

/** MIND categories → Portuguese search terms for YouTube Data API v3. */
export const MIND_CATEGORY_SEARCH_TERMS: Record<string, string> = {
  philosophy: 'filosofia aula documentario',
  science: 'ciencia divulgacao cientifica',
  psychology: 'psicologia comportamento humano',
  astronomy: 'astronomia universo documentario',
  history: 'historia documentario',
  technology: 'tecnologia engenharia software',
  ai: 'inteligencia artificial explicacao',
  communication: 'comunicacao retorica oratoria',
  creativity: 'criatividade processo criativo design',
  finance: 'educacao financeira economia',
  literature: 'literatura analise livros classicos',
  health: 'saude neurociencia sono ciencia',
  culture: 'cultura geopolitica sociedade documentario',
  documentary: 'documentario completo',
  education: 'aprendizado metodo estudo',
};

export function resolveCategorySearchTerm(categoryId?: string, q?: string): string | undefined {
  const trimmedQ = q?.trim();
  if (trimmedQ) return trimmedQ;
  if (!categoryId) return undefined;
  const normalized = categoryId.trim().toLowerCase();
  return MIND_CATEGORY_SEARCH_TERMS[normalized] ?? categoryId.trim();
}

/** Official YouTube category ids → MIND knowledge branches. */
const CATEGORY_MAP: Record<string, string[]> = {
  '1': ['culture'],
  '2': ['technology'],
  '10': ['creativity'],
  '15': ['science'],
  '17': ['health'],
  '19': ['culture'],
  '20': ['culture'],
  '22': ['culture'],
  '23': ['communication'],
  '24': ['culture'],
  '25': ['culture'],
  '26': ['creativity'],
  '27': ['science'],
  '28': ['science', 'technology'],
  '29': ['culture'],
};

export function mapYoutubeCategory(categoryId: string | undefined): string[] {
  if (!categoryId) return [];
  return CATEGORY_MAP[categoryId] ?? [];
}

export interface YoutubeProvider {
  isConfigured(): boolean;
  search(options: YoutubeSearchOptions | string, maxResults?: number): Promise<YoutubeSearchResult>;
  getVideos(videoIds: string[]): Promise<YoutubeVideoMetadata[]>;
  getChannels(channelIds: string[]): Promise<YoutubeChannelMetadata[]>;
  searchChannels(query: string, maxResults?: number): Promise<YoutubeChannelMetadata[]>;
}

export function createYoutubeProvider(options: {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  maxCacheEntries?: number;
}): YoutubeProvider {
  const { apiKey } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => Date.now());
  const maxEntries = options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES;

  const searchCache = new LruTtlCache<{
    items: YoutubeVideoMetadata[];
    nextPageToken: string | null;
    totalResults: number;
  }>(maxEntries, now);
  const videoCache = new LruTtlCache<YoutubeVideoMetadata>(maxEntries, now);
  const channelCache = new LruTtlCache<YoutubeChannelMetadata>(maxEntries, now);

  async function call<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
    if (!apiKey) throw new YoutubeApiError('YOUTUBE_API_KEY ausente.', 503, 'not_configured');
    const url = new URL(`${YOUTUBE_API_BASE}/${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
    }
    url.searchParams.set('key', apiKey);
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as YoutubeErrorBody;
      const reasons = (body.error?.errors ?? []).map((err) => err.reason).filter((r): r is string => Boolean(r));
      const rawReason = reasons[0];
      if (
        (response.status === 403 || response.status === 429) &&
        (rawReason === 'quotaExceeded' || rawReason === 'dailyLimitExceeded')
      ) {
        throw new YoutubeApiError(
          'Cota diária da YouTube Data API v3 excedida. Tente novamente após a renovação diária.',
          response.status,
          'quota_exceeded',
        );
      }
      throw new YoutubeApiError(
        body.error?.message ?? `YouTube respondeu ${response.status}.`,
        response.status,
        rawReason,
      );
    }
    return (await response.json()) as T;
  }

  async function getVideos(videoIds: string[]): Promise<YoutubeVideoMetadata[]> {
    const uniqueIds = [...new Set(videoIds.map((id) => id.trim()).filter(Boolean))];
    if (uniqueIds.length === 0) return [];

    const missingIds: string[] = [];
    for (const id of uniqueIds) {
      if (!videoCache.get(id)) missingIds.push(id);
    }

    for (let index = 0; index < missingIds.length; index += 50) {
      const chunk = missingIds.slice(index, index + 50);
      const details = await call<VideosListResponse>('videos', {
        part: 'snippet,contentDetails,statistics,status',
        id: chunk.join(','),
      });

      for (const item of details.items ?? []) {
        const id = item.id;
        if (!id) continue;
        const snippet = item.snippet ?? {};
        const durationSeconds = parseIsoDuration(item.contentDetails?.duration ?? 'PT0S');
        if (durationSeconds <= 0) continue;
        const embeddable = item.status?.embeddable !== false;
        if (!embeddable) continue;
        const viewCount = item.statistics?.viewCount !== undefined ? Number(item.statistics.viewCount) : undefined;
        const likeCount = item.statistics?.likeCount !== undefined ? Number(item.statistics.likeCount) : undefined;
        const thumbnailUrl = pickThumbnailUrl(snippet.thumbnails);

        const metadata: YoutubeVideoMetadata = {
          youtubeId: id,
          title: snippet.title ?? 'Sem título',
          description: snippet.description ?? '',
          channelYoutubeId: snippet.channelId ?? 'unknown',
          channelName: snippet.channelTitle ?? 'Canal desconhecido',
          ...(thumbnailUrl ? { thumbnailUrl } : {}),
          publishedAt: snippet.publishedAt ?? new Date(0).toISOString(),
          durationSeconds,
          ...(viewCount !== undefined && Number.isFinite(viewCount) ? { viewCount } : {}),
          ...(likeCount !== undefined && Number.isFinite(likeCount) ? { likeCount } : {}),
          ...(snippet.categoryId ? { youtubeCategoryId: snippet.categoryId } : {}),
          isShort: durationSeconds <= 60,
          embeddable,
        };
        videoCache.set(id, metadata, METADATA_CACHE_TTL_MS);
      }
    }

    const result: YoutubeVideoMetadata[] = [];
    for (const id of uniqueIds) {
      const cached = videoCache.get(id);
      if (cached) result.push(cached);
    }
    return result;
  }

  async function getChannels(channelIds: string[]): Promise<YoutubeChannelMetadata[]> {
    const uniqueIds = [...new Set(channelIds.map((id) => id.trim()).filter(Boolean))];
    if (uniqueIds.length === 0) return [];

    const missingIds: string[] = [];
    for (const id of uniqueIds) {
      if (!channelCache.get(id)) missingIds.push(id);
    }

    for (let index = 0; index < missingIds.length; index += 50) {
      const chunk = missingIds.slice(index, index + 50);
      const response = await call<ChannelsListResponse>('channels', {
        part: 'snippet,statistics',
        id: chunk.join(','),
      });

      for (const item of response.items ?? []) {
        const id = item.id;
        if (!id) continue;
        const snippet = item.snippet ?? {};
        const stats = item.statistics ?? {};
        const avatarUrl = pickThumbnailUrl(snippet.thumbnails);
        const subscriberCount =
          !stats.hiddenSubscriberCount && stats.subscriberCount !== undefined
            ? Number(stats.subscriberCount)
            : undefined;
        const videoCount = stats.videoCount !== undefined ? Number(stats.videoCount) : undefined;

        const metadata: YoutubeChannelMetadata = {
          youtubeId: id,
          name: snippet.title ?? 'Canal desconhecido',
          ...(snippet.customUrl ? { handle: snippet.customUrl } : {}),
          ...(snippet.description ? { description: snippet.description } : {}),
          ...(avatarUrl ? { avatarUrl } : {}),
          ...(subscriberCount !== undefined && Number.isFinite(subscriberCount) ? { subscriberCount } : {}),
          ...(videoCount !== undefined && Number.isFinite(videoCount) ? { videoCount } : {}),
        };
        channelCache.set(id, metadata, METADATA_CACHE_TTL_MS);
      }
    }

    const result: YoutubeChannelMetadata[] = [];
    for (const id of uniqueIds) {
      const cached = channelCache.get(id);
      if (cached) result.push(cached);
    }
    return result;
  }

  return {
    isConfigured: () => Boolean(apiKey),

    async search(input, legacyMaxResults) {
      const opts: YoutubeSearchOptions =
        typeof input === 'string'
          ? { q: input, ...(legacyMaxResults !== undefined ? { maxResults: legacyMaxResults } : {}) }
          : input;

      const q = opts.q?.trim() || undefined;
      const channelId = opts.channelId?.trim() || undefined;
      if (!q && !channelId) {
        return { items: [], nextPageToken: null, totalResults: 0, cached: false };
      }

      const maxResults = Math.min(12, Math.max(1, Math.floor(opts.maxResults ?? 10)));
      const order = opts.order ?? 'relevance';
      const videoDuration = opts.videoDuration ?? 'any';
      const relevanceLanguage = opts.relevanceLanguage?.trim() || 'pt';

      const cacheKey = JSON.stringify([
        'search',
        q?.toLowerCase() ?? '',
        channelId ?? '',
        order,
        videoDuration,
        opts.publishedAfter ?? '',
        opts.pageToken ?? '',
        maxResults,
        relevanceLanguage,
        opts.videoCategoryId ?? '',
      ]);

      const cached = searchCache.get(cacheKey);
      if (cached) {
        return { ...cached, cached: true };
      }

      const searchResponse = await call<SearchListResponse>('search', {
        part: 'snippet',
        ...(q ? { q } : {}),
        ...(channelId ? { channelId } : {}),
        type: 'video',
        order,
        ...(videoDuration !== 'any' ? { videoDuration } : {}),
        ...(opts.publishedAfter ? { publishedAfter: opts.publishedAfter } : {}),
        ...(opts.pageToken ? { pageToken: opts.pageToken } : {}),
        ...(opts.videoCategoryId ? { videoCategoryId: opts.videoCategoryId } : {}),
        maxResults,
        videoEmbeddable: 'true',
        relevanceLanguage,
      });

      const ids = (searchResponse.items ?? [])
        .map((item) => item.id?.videoId)
        .filter((id): id is string => Boolean(id));

      const items = ids.length > 0 ? await getVideos(ids) : [];
      const payload = {
        items,
        nextPageToken: searchResponse.nextPageToken ?? null,
        totalResults: searchResponse.pageInfo?.totalResults ?? items.length,
      };
      searchCache.set(cacheKey, payload, SEARCH_CACHE_TTL_MS);

      return { ...payload, cached: false };
    },

    getVideos,
    getChannels,

    async searchChannels(query, maxResults = 10) {
      const q = query.trim();
      if (!q) return [];
      const response = await call<SearchListResponse>('search', {
        part: 'snippet',
        q,
        type: 'channel',
        maxResults: Math.min(12, Math.max(1, Math.floor(maxResults))),
      });
      const ids = (response.items ?? [])
        .map((item) => item.snippet?.channelId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0);
      if (ids.length === 0) return [];
      return getChannels([...new Set(ids)]);
    },
  };
}
