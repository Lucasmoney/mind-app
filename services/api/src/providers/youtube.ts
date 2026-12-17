/**
 * YouTube Data API v3 gateway (official API only).
 *
 * Rules encoded here:
 * - no download, scraping or ad removal: playback is the official embed;
 * - `search.list` is expensive (100 calls/day by default), so callers only
 *   search on an explicit user query and cache metadata in Postgres;
 * - without YOUTUBE_API_KEY the provider reports `isConfigured() === false` and
 *   the API answers with the demo catalog + an explicit setup hint.
 */

const YOUTUBE_API_BASE = 'https://youtube.googleapis.com/youtube/v3';

export interface YoutubeVideoMetadata {
  youtubeId: string;
  title: string;
  description: string;
  channelYoutubeId: string;
  channelName: string;
  publishedAt: string;
  durationSeconds: number;
  viewCount?: number;
  youtubeCategoryId?: string;
  isShort: boolean;
  embeddable: boolean;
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
}

interface YoutubeErrorBody {
  error?: { message?: string; errors?: { reason?: string }[] };
}

interface SearchListResponse {
  items?: { id?: { videoId?: string }; snippet?: Record<string, unknown> }[];
}

interface VideosListResponse {
  items?: {
    id?: string;
    snippet?: Record<string, unknown>;
    contentDetails?: { duration?: string };
    statistics?: { viewCount?: string };
    status?: { embeddable?: boolean };
  }[];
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
  search(query: string, maxResults?: number): Promise<YoutubeVideoMetadata[]>;
}

export function createYoutubeProvider(options: {
  apiKey?: string;
  fetchImpl?: typeof fetch;
}): YoutubeProvider {
  const { apiKey } = options;
  const fetchImpl = options.fetchImpl ?? fetch;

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
      throw new YoutubeApiError(
        body.error?.message ?? `YouTube respondeu ${response.status}.`,
        response.status,
        body.error?.errors?.[0]?.reason,
      );
    }
    return (await response.json()) as T;
  }

  return {
    isConfigured: () => Boolean(apiKey),

    async search(query, maxResults = 10) {
      const search = await call<SearchListResponse>('search', {
        part: 'snippet',
        q: query,
        type: 'video',
        maxResults: Math.min(10, Math.max(1, maxResults)),
        videoEmbeddable: 'true',
        relevanceLanguage: 'pt',
      });
      const ids = (search.items ?? [])
        .map((item) => item.id?.videoId)
        .filter((id): id is string => Boolean(id));
      if (ids.length === 0) return [];

      const details = await call<VideosListResponse>('videos', {
        part: 'snippet,contentDetails,statistics,status',
        id: ids.join(','),
      });

      const byId = new Map((details.items ?? []).map((item) => [item.id ?? '', item]));
      const result: YoutubeVideoMetadata[] = [];
      for (const id of ids) {
        const item = byId.get(id);
        if (!item) continue;
        const snippet = (item.snippet ?? {}) as {
          title?: string;
          description?: string;
          channelId?: string;
          channelTitle?: string;
          publishedAt?: string;
          categoryId?: string;
        };
        const durationSeconds = parseIsoDuration(item.contentDetails?.duration ?? 'PT0S');
        if (durationSeconds <= 0) continue;
        const embeddable = item.status?.embeddable !== false;
        if (!embeddable) continue;
        const viewCount = item.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined;
        result.push({
          youtubeId: id,
          title: snippet.title ?? 'Sem título',
          description: snippet.description ?? '',
          channelYoutubeId: snippet.channelId ?? 'unknown',
          channelName: snippet.channelTitle ?? 'Canal desconhecido',
          publishedAt: snippet.publishedAt ?? new Date(0).toISOString(),
          durationSeconds,
          ...(viewCount !== undefined && Number.isFinite(viewCount) ? { viewCount } : {}),
          ...(snippet.categoryId ? { youtubeCategoryId: snippet.categoryId } : {}),
          isShort: durationSeconds <= 60,
          embeddable,
        });
      }
      return result;
    },
  };
}
