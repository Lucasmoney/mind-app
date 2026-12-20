import type { Channel, Video } from '@mind/core';
import { ApiError, apiRequest, getAccessToken } from '@/services/apiClient';

/**
 * Official YouTube / MIND API gateway client.
 *
 * - Public discovery endpoints (`/v1/videos*`) send `auth: true` only when a
 *   session token exists, and `auth: false` when signed out.
 * - OAuth integration endpoints (`/v1/integrations/youtube/*`) always require
 *   an authenticated MIND session (`auth: true`).
 * - Never scrapes or fetches unapproved video streams.
 */

export type MindVideo = Video & { embeddable?: boolean };

export interface YoutubeSetupRequired {
  integration?: string;
  envVar: string;
  hint: string;
}

export type VideoOrder = 'relevance' | 'date' | 'viewCount';
export type VideoDuration = 'any' | 'short' | 'medium' | 'long';

export interface SearchVideosParams {
  q?: string;
  categoryId?: string;
  channelId?: string;
  order?: VideoOrder;
  duration?: VideoDuration;
  publishedAfter?: string;
  pageToken?: string;
  relevanceLanguage?: string;
  limit?: number;
  offset?: number;
}

export interface SearchVideosResponse {
  items: MindVideo[];
  source: 'youtube' | 'catalog' | 'demo';
  searchEnabled: boolean;
  setupRequired: YoutubeSetupRequired | null;
  quotaExceeded?: boolean;
  total: number;
  nextPageToken: string | null;
  pageToken: string | null;
  nextOffset?: number | null;
}

export interface ExploreCategory {
  id: string;
  label: string;
  description?: string;
}

export interface ExploreReason {
  videoId: string;
  bucket: string;
  reasons: string[];
}

export interface ExploreVideosParams {
  categoryId?: string;
  limit?: number;
}

export interface ExploreVideosResponse {
  items: MindVideo[];
  categories: ExploreCategory[];
  reasons: ExploreReason[];
  source: 'youtube' | 'catalog' | 'demo';
  searchEnabled: boolean;
  setupRequired: YoutubeSetupRequired | null;
  quotaExceeded: boolean;
  nextPageToken: string | null;
  hasMore: boolean;
}

export interface ChannelVideosParams {
  q?: string;
  order?: VideoOrder;
  duration?: VideoDuration;
  publishedAfter?: string;
  pageToken?: string;
  limit?: number;
  offset?: number;
}

export interface ChannelVideosResponse {
  channel: Channel;
  items: MindVideo[];
  source: 'youtube' | 'catalog' | 'demo';
  searchEnabled: boolean;
  setupRequired: YoutubeSetupRequired | null;
  quotaExceeded: boolean;
  total: number;
  nextPageToken: string | null;
  pageToken: string | null;
  nextOffset?: number | null;
}

export interface YoutubeOAuthStatus {
  configured: boolean;
  connected: boolean;
  scope: string;
  email?: string;
  scopes?: string[];
  expiresAt?: string | null;
  setupRequired?: YoutubeSetupRequired;
}

export interface YoutubeAuthUrlResponse {
  url: string;
  state: string;
  scopes: string[];
  expiresAt: string;
}

export interface YoutubeExchangeInput {
  code: string;
  state: string;
  redirectUri?: string;
}

export interface YoutubeExchangeResponse {
  connected: boolean;
  email?: string;
  scopes: string[];
  expiresAt: string | null;
}

export interface YoutubeSubscription {
  channelId: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  subscriberCount?: number;
}

export interface YoutubePlaylist {
  id: string;
  title: string;
  description?: string;
  itemCount: number;
  thumbnailUrl?: string;
}

export interface YoutubeSubscriptionsResponse {
  items: YoutubeSubscription[];
  nextPageToken: string | null;
}

export interface YoutubePlaylistsResponse {
  items: YoutubePlaylist[];
  nextPageToken: string | null;
}

async function resolveOptionalAuth(): Promise<boolean> {
  const token = await getAccessToken();
  return Boolean(token);
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 429) return true;
  if (error.code === 'quota_exceeded' || error.code === 'too_many_requests') {
    return /cota|quota/i.test(error.message) || error.code === 'quota_exceeded';
  }
  return /cota diária|quotaexceeded/i.test(error.message);
}

export function parseYoutubeAuthCallback(rawInput: string): {
  code?: string;
  state?: string;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return {};

  if (trimmed.includes('://') || trimmed.includes('?')) {
    const queryPart = trimmed.includes('?') ? trimmed.split('?')[1] ?? '' : '';
    const cleanedQuery = queryPart.split('#')[0] ?? '';
    const params = new URLSearchParams(cleanedQuery);
    const code = params.get('code')?.trim() || undefined;
    const state = params.get('state')?.trim() || undefined;
    const error = params.get('error')?.trim() || undefined;
    return {
      ...(code ? { code } : {}),
      ...(state ? { state } : {}),
      ...(error ? { error } : {}),
    };
  }

  return { code: trimmed };
}

export const youtubeService = {
  async searchVideos(params: SearchVideosParams = {}): Promise<SearchVideosResponse> {
    const query = new URLSearchParams();
    if (params.q?.trim()) query.set('q', params.q.trim());
    if (params.categoryId) query.set('categoryId', params.categoryId);
    if (params.channelId) query.set('channelId', params.channelId);
    if (params.order) query.set('order', params.order);
    if (params.duration && params.duration !== 'any') query.set('duration', params.duration);
    if (params.publishedAfter) query.set('publishedAfter', params.publishedAfter);
    if (params.pageToken) query.set('pageToken', params.pageToken);
    if (params.relevanceLanguage) query.set('relevanceLanguage', params.relevanceLanguage);
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.offset !== undefined) query.set('offset', String(params.offset));

    const qs = query.toString();
    const auth = await resolveOptionalAuth();
    return apiRequest<SearchVideosResponse>(`/v1/videos${qs ? `?${qs}` : ''}`, { auth });
  },

  async exploreVideos(params: ExploreVideosParams = {}): Promise<ExploreVideosResponse> {
    const query = new URLSearchParams();
    if (params.categoryId) query.set('categoryId', params.categoryId);
    if (params.limit !== undefined) query.set('limit', String(params.limit));

    const qs = query.toString();
    const auth = await resolveOptionalAuth();
    return apiRequest<ExploreVideosResponse>(`/v1/videos/explore${qs ? `?${qs}` : ''}`, { auth });
  },

  async fetchChannelVideos(channelId: string, params: ChannelVideosParams = {}): Promise<ChannelVideosResponse> {
    const query = new URLSearchParams();
    if (params.q?.trim()) query.set('q', params.q.trim());
    if (params.order) query.set('order', params.order);
    if (params.duration && params.duration !== 'any') query.set('duration', params.duration);
    if (params.publishedAfter) query.set('publishedAfter', params.publishedAfter);
    if (params.pageToken) query.set('pageToken', params.pageToken);
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.offset !== undefined) query.set('offset', String(params.offset));

    const qs = query.toString();
    const auth = await resolveOptionalAuth();
    return apiRequest<ChannelVideosResponse>(
      `/v1/videos/channels/${encodeURIComponent(channelId)}${qs ? `?${qs}` : ''}`,
      { auth },
    );
  },

  async fetchVideoById(id: string): Promise<MindVideo> {
    const auth = await resolveOptionalAuth();
    return apiRequest<MindVideo>(`/v1/videos/${encodeURIComponent(id)}`, { auth });
  },

  async getYoutubeOAuthStatus(): Promise<YoutubeOAuthStatus> {
    return apiRequest<YoutubeOAuthStatus>('/v1/integrations/youtube/status', { auth: true });
  },

  async getYoutubeAuthUrl(redirectUri?: string): Promise<YoutubeAuthUrlResponse> {
    const query = new URLSearchParams();
    if (redirectUri?.trim()) query.set('redirectUri', redirectUri.trim());
    const qs = query.toString();
    return apiRequest<YoutubeAuthUrlResponse>(
      `/v1/integrations/youtube/auth-url${qs ? `?${qs}` : ''}`,
      { auth: true },
    );
  },

  async exchangeYoutubeCode(body: YoutubeExchangeInput): Promise<YoutubeExchangeResponse> {
    return apiRequest<YoutubeExchangeResponse>('/v1/integrations/youtube/exchange', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(body),
    });
  },

  async disconnectYoutube(): Promise<{ disconnected: boolean }> {
    return apiRequest<{ disconnected: boolean }>('/v1/integrations/youtube/disconnect', {
      method: 'DELETE',
      auth: true,
    });
  },

  async fetchYoutubeSubscriptions(params: { limit?: number; pageToken?: string } = {}): Promise<YoutubeSubscriptionsResponse> {
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.pageToken) query.set('pageToken', params.pageToken);
    const qs = query.toString();
    return apiRequest<YoutubeSubscriptionsResponse>(
      `/v1/integrations/youtube/subscriptions${qs ? `?${qs}` : ''}`,
      { auth: true },
    );
  },

  async fetchYoutubePlaylists(params: { limit?: number; pageToken?: string } = {}): Promise<YoutubePlaylistsResponse> {
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.pageToken) query.set('pageToken', params.pageToken);
    const qs = query.toString();
    return apiRequest<YoutubePlaylistsResponse>(
      `/v1/integrations/youtube/playlists${qs ? `?${qs}` : ''}`,
      { auth: true },
    );
  },
};
