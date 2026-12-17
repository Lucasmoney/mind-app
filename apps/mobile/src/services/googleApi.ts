import { apiRequest, isApiConfigured } from './apiClient';

export interface GoogleSetup {
  envVar: string;
  hint: string;
}

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  email?: string;
  scopes?: string[];
  expiresAt?: string | null;
  setupRequired?: GoogleSetup;
}

export interface GoogleSubscription {
  channelId: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  subscriberCount?: number;
}

export interface GooglePlaylist {
  id: string;
  title: string;
  description?: string;
  itemCount: number;
  thumbnailUrl?: string;
}

export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  if (!isApiConfigured) {
    return {
      configured: false,
      connected: false,
      setupRequired: {
        envVar: 'EXPO_PUBLIC_API_URL',
        hint: 'Configure o backend MIND para conectar uma conta Google.',
      },
    };
  }
  return apiRequest<GoogleStatus>('/v1/google/status');
}

export async function createGoogleConnectUrl(): Promise<string> {
  const data = await apiRequest<{ url: string }>('/v1/google/connect');
  return data.url;
}

export async function fetchSubscriptions(
  limit = 50,
): Promise<{ items: GoogleSubscription[]; nextPageToken?: string | null }> {
  return apiRequest(`/v1/google/subscriptions?limit=${limit}`);
}

export async function fetchPlaylists(): Promise<{ items: GooglePlaylist[]; nextPageToken?: string | null }> {
  return apiRequest('/v1/google/playlists');
}

export async function disconnectGoogle(): Promise<void> {
  await apiRequest('/v1/google', { method: 'DELETE' });
}
