import type { Channel, Video } from '@mind/core';
import { apiRequest } from '@/services/apiClient';

/**
 * Typed client for the MIND content API. The app never calls YouTube directly:
 * the backend holds YOUTUBE_API_KEY and applies quota, cache and policy.
 */

export interface SetupRequired {
  integration: string;
  envVar: string;
  hint: string;
}

export interface SearchVideosResponse {
  items: Video[];
  source: 'youtube' | 'catalog' | 'demo';
  searchEnabled: boolean;
  setupRequired: SetupRequired | null;
  total: number;
  nextPageToken: string | null;
  pageToken: string | null;
  nextOffset?: number | null;
}

export interface SearchVideosParams {
  q?: string;
  categoryId?: string;
  channelId?: string;
  pageToken?: string;
  order?: 'relevance' | 'date' | 'viewCount';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  limit?: number;
}

export async function searchVideos(params: SearchVideosParams = {}): Promise<SearchVideosResponse> {
  const query = new URLSearchParams();
  if (params.q?.trim()) query.set('q', params.q.trim());
  if (params.categoryId) query.set('categoryId', params.categoryId);
  if (params.channelId) query.set('channelId', params.channelId);
  if (params.pageToken) query.set('pageToken', params.pageToken);
  if (params.order) query.set('order', params.order);
  if (params.videoDuration && params.videoDuration !== 'any') query.set('videoDuration', params.videoDuration);
  if (params.limit) query.set('limit', String(params.limit));
  return apiRequest<SearchVideosResponse>(`/v1/videos?${query.toString()}`);
}

export async function fetchRecommended(limit = 6): Promise<Video[]> {
  const data = await apiRequest<{ items: Video[] }>(`/v1/videos/recommended?limit=${limit}`);
  return data.items;
}

export async function fetchVideo(id: string): Promise<Video> {
  return apiRequest<Video>(`/v1/videos/${encodeURIComponent(id)}`);
}

export async function fetchChannel(id: string): Promise<Channel> {
  return apiRequest<Channel>(`/v1/channels/${encodeURIComponent(id)}`);
}

export async function searchChannels(
  q: string,
  limit = 8,
): Promise<{ items: Channel[]; source: string; setupRequired: SetupRequired | null }> {
  const query = new URLSearchParams({ q, limit: String(limit) });
  return apiRequest(`/v1/channels?${query.toString()}`);
}
