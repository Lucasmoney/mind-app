import type { Channel, ContentKind, Video } from '@mind/core';
import { CATEGORY_SEARCH_TERMS } from '@/data/content/categoryQueries';

/**
 * Keyless YouTube source for the MIND app.
 *
 * It reads only public, official YouTube endpoints:
 * - channel RSS feeds (`youtube.com/feeds/videos.xml`) for real video ids and metadata;
 * - oEmbed (`youtube.com/oembed`) to resolve a single known video.
 *
 * There is no scraping of YouTube pages, no download, no ad removal and no
 * private/unofficial API. Playback of every item stays in the official embed.
 * When the MIND backend has YOUTUBE_API_KEY, the Data API search runs first and
 * this module is only the fallback.
 */

export interface PublicYoutubeChannel {
  /** Real YouTube channel id (UC...). */
  id: string;
  name: string;
  handle: string;
  description: string;
  categoryIds: string[];
  kind: ContentKind;
  language: string;
  /** Higher value = shown earlier when there is no specific query. */
  priority: number;
}

export const PUBLIC_YOUTUBE_CHANNELS: PublicYoutubeChannel[] = [
  {
    id: 'UCn9Erjy00mpnWeLnRqhsA1g',
    name: 'Ciência Todo Dia',
    handle: '@cienciatododia',
    description: 'Ciência e pensamento crítico em linguagem acessível.',
    categoryIds: ['science', 'astronomy', 'technology', 'ai', 'psychology', 'education'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 10,
  },
  {
    id: 'UClu474HMt895mVxZdlIHXEA',
    name: 'Nerdologia',
    handle: '@nerdologia',
    description: 'História, ciência e cultura explicadas com rigor.',
    categoryIds: ['history', 'science', 'culture', 'education'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 9,
  },
  {
    id: 'UCKHhA5hN2UohhFDfNXB_cvQ',
    name: 'Manual do Mundo',
    handle: '@manualdomundo',
    description: 'Experimentos e ciência feitos em casa.',
    categoryIds: ['science', 'education', 'technology', 'creativity'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 8,
  },
  {
    id: 'UCrWvhVmt0Qac3HgsjQK62FQ',
    name: 'Curso em Vídeo',
    handle: '@cursoemvideo',
    description: 'Cursos completos de programação e tecnologia.',
    categoryIds: ['programming', 'technology', 'education'],
    kind: 'class',
    language: 'pt-BR',
    priority: 8,
  },
  {
    id: 'UCsXVk37bltHxD1rDPwtNM8Q',
    name: 'Kurzgesagt – In a Nutshell',
    handle: '@kurzgesagt',
    description: 'Ciência, espaço e sociedade em animações curtas.',
    categoryIds: ['science', 'astronomy', 'technology', 'health', 'documentaries', 'education'],
    kind: 'documentary',
    language: 'en',
    priority: 7,
  },
  {
    id: 'UCSfwM5u0Kce6Cce8_S72olg',
    name: 'Rocketseat',
    handle: '@rocketseat',
    description: 'Programação, carreira e tecnologia.',
    categoryIds: ['programming', 'technology', 'ai'],
    kind: 'tutorial',
    language: 'pt-BR',
    priority: 7,
  },
  {
    id: 'UCT4nDeU5pv1XIGySbSK-GgA',
    name: 'O Primo Rico',
    handle: '@primorico',
    description: 'Educação financeira, economia e negócios.',
    categoryIds: ['finance', 'economics', 'business'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 7,
  },
  {
    id: 'UCFzODWkN1gXm4ryOgLK8Deg',
    name: 'Ludoviajante',
    handle: '@ludoviajante',
    description: 'Filosofia, literatura e reflexão em vídeos longos.',
    categoryIds: ['philosophy', 'literature', 'culture', 'personal-development'],
    kind: 'reflection',
    language: 'pt-BR',
    priority: 7,
  },
  {
    id: 'UCel-VAIVXORe47DTgcq3WLg',
    name: 'Impérios AD',
    handle: '@imperiosad',
    description: 'História e documentários sobre civilizações.',
    categoryIds: ['history', 'documentaries', 'culture', 'geopolitics'],
    kind: 'documentary',
    language: 'pt-BR',
    priority: 7,
  },
  {
    id: 'UChcAczGVMrjZ7cCTgpVYXRQ',
    name: 'FISICATOTAL',
    handle: '@fisicatotal',
    description: 'Física e ciências explicadas para estudantes.',
    categoryIds: ['science', 'astronomy', 'education'],
    kind: 'class',
    language: 'pt-BR',
    priority: 6,
  },
  {
    id: 'UCwSxSJqGpSRpEsq5-YUbM8g',
    name: 'Professor Noslen',
    handle: '@professornoslen',
    description: 'Literatura, gramática e comunicação.',
    categoryIds: ['literature', 'education', 'communication', 'speaking'],
    kind: 'class',
    language: 'pt-BR',
    priority: 6,
  },
  {
    id: 'UCx7HKmnCIIbRBF2FjAoV0bg',
    name: 'Débora Aladim',
    handle: '@deboraaladim',
    description: 'História, literatura e estudos.',
    categoryIds: ['literature', 'history', 'education'],
    kind: 'class',
    language: 'pt-BR',
    priority: 6,
  },
  {
    id: 'UCFiEI1kDHlO9UQtxx0wj-XA',
    name: 'Minutos Psíquicos',
    handle: '@minutospsiquicos',
    description: 'Psicologia e comportamento baseados em evidência.',
    categoryIds: ['psychology', 'health', 'personal-development'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 6,
  },
  {
    id: 'UCkJ8uPxz6UvoI6ihgQJZnww',
    name: 'DW Brasil',
    handle: '@dwbrasil',
    description: 'Jornalismo, cultura e geopolítica.',
    categoryIds: ['documentaries', 'culture', 'geopolitics', 'history', 'economics'],
    kind: 'documentary',
    language: 'pt-BR',
    priority: 6,
  },
  {
    id: 'UCdmGjywrxeOPfC7vDllmSgQ',
    name: 'TecMundo',
    handle: '@tecmundo',
    description: 'Tecnologia, ciência e cultura digital.',
    categoryIds: ['technology', 'ai', 'programming', 'science'],
    kind: 'analysis',
    language: 'pt-BR',
    priority: 6,
  },
  {
    id: 'UCdKJlY5eAoSumIlcOcYxIGg',
    name: 'Nunca vi 1 cientista',
    handle: '@nuncavi1cientista',
    description: 'Ciência e saúde explicadas por cientistas.',
    categoryIds: ['science', 'health', 'education'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 5,
  },
  {
    id: 'UCLd1uPwLg_HqNwVx_39i8yw',
    name: 'CanalTech Oficial',
    handle: '@canaltechoficial',
    description: 'Notícias e explicações de tecnologia.',
    categoryIds: ['technology', 'ai', 'programming'],
    kind: 'analysis',
    language: 'pt-BR',
    priority: 5,
  },
  {
    id: 'UCsooa4yRKGN_zEE8iknghZA',
    name: 'TED-Ed',
    handle: '@teded',
    description: 'Aulas curtas de ciência, filosofia e literatura.',
    categoryIds: ['education', 'philosophy', 'literature', 'science', 'psychology', 'health', 'creativity'],
    kind: 'educational',
    language: 'en',
    priority: 6,
  },
  {
    id: 'UCHnyfMqiRRG1u-2MsSQLbXA',
    name: 'Veritasium',
    handle: '@veritasium',
    description: 'Ciência e engenharia com perguntas contraintuitivas.',
    categoryIds: ['science', 'technology', 'education', 'ai'],
    kind: 'documentary',
    language: 'en',
    priority: 5,
  },
  {
    id: 'UCYO_jab_esuFRV4b17AJtAw',
    name: '3Blue1Brown',
    handle: '@3blue1brown',
    description: 'Matemática, computação e inteligência artificial.',
    categoryIds: ['science', 'technology', 'ai', 'education'],
    kind: 'class',
    language: 'en',
    priority: 4,
  },
  {
    id: 'UCX6b17PVsYBQ0ip5gyeme-Q',
    name: 'CrashCourse',
    handle: '@crashcourse',
    description: 'Cursos visuais de história, ciência e humanidades.',
    categoryIds: ['history', 'literature', 'science', 'philosophy', 'economics', 'psychology', 'education'],
    kind: 'class',
    language: 'en',
    priority: 5,
  },
  {
    id: 'UCXj2oSzwg6G0iBjKg33joMQ',
    name: 'Khan Academy Brasil',
    handle: '@khanacademybrasil',
    description: 'Aulas gratuitas de matemática, ciências e mais.',
    categoryIds: ['education', 'science', 'finance', 'literature', 'programming', 'economics'],
    kind: 'class',
    language: 'pt-BR',
    priority: 5,
  },
  {
    id: 'UCU5JicSrEM5A63jkJ2QvGYw',
    name: 'Filipe Deschamps',
    handle: '@filipedeschamps',
    description: 'Programação, tecnologia e carreira em software.',
    categoryIds: ['programming', 'technology', 'ai', 'business'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 5,
  },
  {
    id: 'UC9zqTTVeClpqMQ5CLuJdWtw',
    name: 'Drauzio Varella',
    handle: '@drauziovarella',
    description: 'Saúde e ciência para o dia a dia.',
    categoryIds: ['health', 'science', 'education'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 5,
  },
  {
    id: 'UCWq1xltHB2fDe6YkYoOrryg',
    name: 'Canal do Schwarza',
    handle: '@canaldoschwarza',
    description: 'Ciência, espaço e tecnologia em linguagem simples.',
    categoryIds: ['science', 'astronomy', 'education', 'technology', 'documentaries'],
    kind: 'educational',
    language: 'pt-BR',
    priority: 5,
  },
];

const CHANNEL_BY_ID = new Map(PUBLIC_YOUTUBE_CHANNELS.map((channel) => [channel.id, channel]));
const CHANNEL_BY_NAME = new Map(PUBLIC_YOUTUBE_CHANNELS.map((channel) => [channel.name.toLocaleLowerCase(), channel]));

const FEED_BASE = 'https://www.youtube.com/feeds/videos.xml?channel_id=';
const OEMBED_BASE = 'https://www.youtube.com/oembed?format=json&url=';
const FEED_TTL_MS = 15 * 60 * 1000;
const FAILURE_TTL_MS = 2 * 60 * 1000;
const MAX_SEARCH_CHANNELS = 10;

interface FeedCacheEntry {
  expiresAt: number;
  items: Video[];
}

const feedCache = new Map<string, FeedCacheEntry>();
const inFlight = new Map<string, Promise<Video[]>>();

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function pickTag(block: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(block);
  return match?.[1] ? decodeEntities(match[1].trim()) : undefined;
}

function pickAttribute(block: string, tag: string, attribute: string): string | undefined {
  const tagMatch = new RegExp(`<${tag}\\s[^>]*>`).exec(block);
  if (!tagMatch) return undefined;
  const attrMatch = new RegExp(`${attribute}="([^"]*)"`).exec(tagMatch[0]);
  return attrMatch?.[1] ? decodeEntities(attrMatch[1]) : undefined;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function cleanDescription(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.replace(/\r/g, '').trim();
  return trimmed.length > 1200 ? `${trimmed.slice(0, 1200)}…` : trimmed;
}

/** Parse one channel RSS feed into real YouTube videos (never demo data). */
export function parseFeedXml(xml: string, channel: PublicYoutubeChannel): Video[] {
  const channelName = pickTag(xml.split('<entry>')[0] ?? '', 'title') ?? channel.name;
  const entries = xml.split('<entry>').slice(1);
  const videos: Video[] = [];
  for (const rawEntry of entries) {
    const entry = rawEntry.split('</entry>')[0] ?? rawEntry;
    const youtubeId = pickTag(entry, 'yt:videoId');
    const title = pickTag(entry, 'title');
    if (!youtubeId || !title) continue;
    const publishedAt = pickTag(entry, 'published') ?? '';
    const description = cleanDescription(pickTag(entry, 'media:description'));
    const feedThumb = pickAttribute(entry, 'media:thumbnail', 'url');
    const views = pickAttribute(entry, 'media:statistics', 'views');
    const viewCount = views !== undefined && Number.isFinite(Number(views)) ? Number(views) : undefined;

    videos.push({
      id: `yt-${youtubeId}`,
      youtubeId,
      title,
      channelId: channel.id,
      channelName,
      description,
      thumbnailUrl: feedThumb ?? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      durationSeconds: 0,
      categoryIds: channel.categoryIds,
      kind: channel.kind,
      publishedAt,
      ...(viewCount !== undefined ? { viewCount } : {}),
      isShort: false,
      isKids: false,
      clickbaitScore: 0.1,
      language: channel.language,
      isDemo: false,
    });
  }
  return videos;
}

function queryTokens(query: string): string[] {
  return normalizeText(query)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
}

/** True when every meaningful token of the query appears in the video text. */
export function matchesQuery(video: Video, query: string): boolean {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return true;
  const haystack = normalizeText(
    `${video.title} ${video.description} ${video.channelName} ${video.categoryIds.join(' ')}`,
  );
  return tokens.every((token) => haystack.includes(token));
}

function relevanceScore(video: Video, query: string): number {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return 0;
  const title = normalizeText(video.title);
  const description = normalizeText(video.description);
  let score = 0;
  for (const token of tokens) {
    if (title.includes(token)) score += 3;
    else if (description.includes(token)) score += 1;
  }
  return score;
}

const CATEGORY_KEYWORDS: { categoryId: string; tokens: string[] }[] = Object.entries(CATEGORY_SEARCH_TERMS).map(
  ([categoryId, phrase]) => ({
    categoryId,
    tokens: normalizeText(phrase)
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 4),
  }),
);

/** Categories suggested by the words typed by the user (filosofia → philosophy...). */
export function inferCategoriesFromQuery(query: string): string[] {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return [];
  const found = new Set<string>();
  for (const entry of CATEGORY_KEYWORDS) {
    for (const token of tokens) {
      if (entry.tokens.some((keyword) => keyword.startsWith(token) || token.startsWith(keyword))) {
        found.add(entry.categoryId);
        break;
      }
    }
  }
  for (const token of tokens) {
    for (const channel of PUBLIC_YOUTUBE_CHANNELS) {
      if (normalizeText(channel.name).includes(token)) {
        for (const categoryId of channel.categoryIds) found.add(categoryId);
      }
    }
  }
  return [...found];
}

export function selectChannelsForQuery(options: {
  q?: string;
  categoryId?: string;
  channelId?: string;
}): PublicYoutubeChannel[] {
  const categoryId = options.categoryId === 'documentary' ? 'documentaries' : options.categoryId;

  if (options.channelId) {
    const curated = CHANNEL_BY_ID.get(options.channelId);
    if (curated) return [curated];
    if (options.channelId.startsWith('UC') && options.channelId.length > 10) {
      return [
        {
          id: options.channelId,
          name: 'Canal do YouTube',
          handle: '',
          description: '',
          categoryIds: categoryId ? [categoryId] : [],
          kind: 'educational',
          language: 'pt-BR',
          priority: 0,
        },
      ];
    }
    return [];
  }

  const q = options.q?.trim();
  if (q) {
    const inferred = new Set(inferCategoriesFromQuery(q));
    const tokens = queryTokens(q);
    const scored = PUBLIC_YOUTUBE_CHANNELS.map((channel) => {
      let score = 0;
      const name = normalizeText(channel.name);
      if (tokens.some((token) => name.includes(token))) score += 10;
      for (const itemCategoryId of channel.categoryIds) {
        if (inferred.has(itemCategoryId)) score += 5;
        if (categoryId && itemCategoryId === categoryId) score += 4;
      }
      score += channel.priority / 100;
      return { channel, score };
    }).sort((a, b) => b.score - a.score);
    return scored.slice(0, MAX_SEARCH_CHANNELS).map((entry) => entry.channel);
  }

  if (categoryId) {
    const matching = PUBLIC_YOUTUBE_CHANNELS.filter((channel) => channel.categoryIds.includes(categoryId));
    if (matching.length > 0) {
      return [...matching].sort((a, b) => b.priority - a.priority).slice(0, MAX_SEARCH_CHANNELS);
    }
  }

  return [...PUBLIC_YOUTUBE_CHANNELS].sort((a, b) => b.priority - a.priority).slice(0, 6);
}

async function fetchWithTimeout(url: string, timeoutMs = 9_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/xml, application/json, text/xml;q=0.9, */*;q=0.8' },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchChannelFeed(channel: PublicYoutubeChannel): Promise<Video[]> {
  const cached = feedCache.get(channel.id);
  if (cached && cached.expiresAt > Date.now()) return cached.items;

  const pending = inFlight.get(channel.id);
  if (pending) return pending;

  const request = (async () => {
    try {
      const response = await fetchWithTimeout(`${FEED_BASE}${encodeURIComponent(channel.id)}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      const items = parseFeedXml(xml, channel);
      feedCache.set(channel.id, { expiresAt: Date.now() + FEED_TTL_MS, items });
      return items;
    } catch {
      feedCache.set(channel.id, { expiresAt: Date.now() + FAILURE_TTL_MS, items: [] });
      return [];
    } finally {
      inFlight.delete(channel.id);
    }
  })();

  inFlight.set(channel.id, request);
  return request;
}

async function mapLimit<T, R>(items: T[], limit: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index]!);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export interface PublicYoutubeSearchOptions {
  q?: string;
  categoryId?: string;
  channelId?: string;
  order?: 'relevance' | 'date' | 'viewCount';
  limit?: number;
}

/**
 * Search the curated real YouTube channels through their public feeds.
 * Best-effort keyless source: full YouTube search needs YOUTUBE_API_KEY.
 */
export async function searchPublicYoutube(options: PublicYoutubeSearchOptions = {}): Promise<Video[]> {
  const limit = Math.min(30, Math.max(1, options.limit ?? 12));
  const channels = selectChannelsForQuery(options);
  if (channels.length === 0) return [];

  const feeds = await mapLimit(channels, 4, (channel) => fetchChannelFeed(channel));
  const seen = new Set<string>();
  let items: Video[] = [];
  for (const feed of feeds) {
    for (const video of feed) {
      if (seen.has(video.id)) continue;
      seen.add(video.id);
      items.push(video);
    }
  }

  const categoryId = options.categoryId === 'documentary' ? 'documentaries' : options.categoryId;
  if (categoryId) {
    items = items.filter((video) => video.categoryIds.includes(categoryId));
  }
  const q = options.q?.trim();
  if (q) {
    items = items.filter((video) => matchesQuery(video, q));
    items.sort((a, b) => relevanceScore(b, q) - relevanceScore(a, q) || b.publishedAt.localeCompare(a.publishedAt));
  } else if (options.order === 'viewCount') {
    items.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
  } else {
    items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }

  return items.slice(0, limit);
}

export function findPublicChannel(id?: string): Channel | undefined {
  if (!id) return undefined;
  const channel = CHANNEL_BY_ID.get(id);
  if (!channel) return undefined;
  return {
    id: channel.id,
    name: channel.name,
    handle: channel.handle,
    description: channel.description,
    avatarSeed: channel.name,
  };
}

export function publicChannelsMatching(term: string, limit = 6): Channel[] {
  const tokens = queryTokens(term);
  if (tokens.length === 0) return [];
  return PUBLIC_YOUTUBE_CHANNELS.filter((channel) => {
    const haystack = normalizeText(
      `${channel.name} ${channel.handle} ${channel.description} ${channel.categoryIds.join(' ')}`,
    );
    return tokens.every((token) => haystack.includes(token));
  })
    .sort((a, b) => b.priority - a.priority)
    .slice(0, limit)
    .map((channel) => ({
      id: channel.id,
      name: channel.name,
      handle: channel.handle,
      description: channel.description,
      avatarSeed: channel.name,
    }));
}

interface OEmbedResponse {
  title?: string;
  author_name?: string;
  author_url?: string;
  thumbnail_url?: string;
}

/** Resolve a single real YouTube video by its `yt-<videoId>` id (cache first, then oEmbed). */
export async function resolvePublicVideo(id: string): Promise<Video | null> {
  if (!id.startsWith('yt-')) return null;
  const youtubeId = id.slice(3);
  if (!/^[A-Za-z0-9_-]{6,}$/.test(youtubeId)) return null;

  for (const entry of feedCache.values()) {
    const found = entry.items.find((video) => video.id === id);
    if (found) return found;
  }

  try {
    const watchUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
    const response = await fetchWithTimeout(`${OEMBED_BASE}${encodeURIComponent(watchUrl)}`, 8_000);
    if (!response.ok) return null;
    const data = (await response.json()) as OEmbedResponse;
    if (!data.title) return null;
    const authorName = data.author_name ?? 'YouTube';
    const channelByIdentity = PUBLIC_YOUTUBE_CHANNELS.find(
      (channel) =>
        channel.name.toLocaleLowerCase() === authorName.toLocaleLowerCase() ||
        (data.author_url ?? '').replace(/\/$/, '').toLocaleLowerCase().endsWith(channel.handle.replace(/^@/, '').toLocaleLowerCase()),
    );
    const channelId = channelByIdentity?.id ?? 'youtube';
    return {
      id,
      youtubeId,
      title: data.title,
      channelId,
      channelName: authorName,
      description: '',
      ...(data.thumbnail_url ? { thumbnailUrl: data.thumbnail_url } : {}),
      durationSeconds: 0,
      categoryIds: channelByIdentity?.categoryIds ?? [],
      kind: channelByIdentity?.kind ?? 'educational',
      publishedAt: '',
      isShort: false,
      isKids: false,
      clickbaitScore: 0.1,
      isDemo: false,
    };
  } catch {
    return null;
  }
}

export function buildFeedXmlForTest(entries: { id: string; title: string; published: string; description?: string; views?: number }[], channelName: string): string {
  const list = entries
    .map(
      (entry) => `<entry>
  <yt:videoId>${entry.id}</yt:videoId>
  <title>${escapeXml(entry.title)}</title>
  <published>${entry.published}</published>
  <media:group>
    <media:description>${escapeXml(entry.description ?? '')}</media:description>
    <media:thumbnail url="https://i.ytimg.com/vi/${entry.id}/hqdefault.jpg"/>
    <media:statistics views="${entry.views ?? 0}"/>
  </media:group>
</entry>`,
    )
    .join('\n');
  return `<feed><title>${escapeXml(channelName)}</title>${list}</feed>`;
}
