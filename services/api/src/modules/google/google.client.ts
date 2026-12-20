import type { GoogleOAuthSettings } from '../../config.js';

/**
 * Google OAuth 2.0 + YouTube Data API v3 clients.
 *
 * Official endpoints only:
 * - authorization: https://accounts.google.com/o/oauth2/v2/auth
 * - token / refresh: https://oauth2.googleapis.com/token
 * - revoke: https://oauth2.googleapis.com/revoke
 * - userinfo: https://www.googleapis.com/oauth2/v3/userinfo
 * - YouTube Data API v3: https://www.googleapis.com/youtube/v3
 *
 * The client secret lives only on the server. Nothing here logs or returns a
 * token, and every request is bounded by an AbortSignal timeout.
 */

export const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
export const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';
export const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/userinfo';
export const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
export const YOUTUBE_GOOGLEAPIS_BASE = 'https://youtube.googleapis.com/youtube/v3';

/** Minimum scopes: identity (openid/email/profile) + read-only YouTube. */
export const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/youtube.readonly',
] as const;

const REQUEST_TIMEOUT_MS = 10_000;

export interface GoogleTokenSet {
  accessToken: string;
  refreshToken?: string;
  expiresInSeconds?: number;
  scope?: string;
  tokenType?: string;
  idToken?: string;
}

export interface GoogleUserInfo {
  sub: string;
  email?: string;
}

export interface YoutubeSubscription {
  channelId: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  subscriberCount?: number;
}

export interface YoutubeSubscriptionPage {
  items: YoutubeSubscription[];
  nextPageToken: string | null;
}

export interface YoutubePlaylist {
  id: string;
  title: string;
  description?: string;
  itemCount: number;
  thumbnailUrl?: string;
}

export interface YoutubePlaylistPage {
  items: YoutubePlaylist[];
  nextPageToken: string | null;
}

export interface YoutubeListOptions {
  limit: number;
  pageToken?: string;
}

export interface YoutubeCaptionTrack {
  id: string;
  language?: string;
  name?: string;
  trackKind?: string;
  isDraft?: boolean;
}

export type GoogleOAuthErrorCode = 'not_configured' | 'invalid_grant' | 'token_request_failed' | 'network_error';

export class GoogleOAuthError extends Error {
  readonly code: GoogleOAuthErrorCode;

  constructor(code: GoogleOAuthErrorCode, message: string) {
    super(message);
    this.name = 'GoogleOAuthError';
    this.code = code;
  }
}

export class GoogleApiError extends Error {
  readonly statusCode: number;
  readonly reason?: string;

  constructor(message: string, statusCode: number, reason?: string) {
    super(message);
    this.name = 'GoogleApiError';
    this.statusCode = statusCode;
    if (reason) this.reason = reason;
  }

  get isUnauthorized(): boolean {
    return this.statusCode === 401;
  }
}

export interface GoogleOAuthClient {
  isConfigured(): boolean;
  buildAuthorizationUrl(input: {
    state: string;
    codeChallenge: string;
    scopes?: readonly string[];
    redirectUri?: string;
  }): string;
  exchangeCode(input: { code: string; codeVerifier: string; redirectUri?: string }): Promise<GoogleTokenSet>;
  refreshAccessToken(refreshToken: string): Promise<GoogleTokenSet>;
  revokeToken(token: string): Promise<void>;
  getUserInfo(accessToken: string): Promise<GoogleUserInfo>;
}

export interface YouTubeApiClient {
  listSubscriptions(accessToken: string, options: YoutubeListOptions): Promise<YoutubeSubscriptionPage>;
  listPlaylists(accessToken: string, options: YoutubeListOptions): Promise<YoutubePlaylistPage>;
  listCaptions?(accessToken: string, videoId: string): Promise<YoutubeCaptionTrack[]>;
  downloadCaption?(accessToken: string, captionId: string): Promise<string>;
}

interface TokenResponseBody {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface ThumbnailSet {
  default?: { url?: string };
  medium?: { url?: string };
  high?: { url?: string };
}

function pickThumbnailUrl(thumbnails?: ThumbnailSet): string | undefined {
  return thumbnails?.high?.url ?? thumbnails?.medium?.url ?? thumbnails?.default?.url;
}

function toTokenSet(body: TokenResponseBody): GoogleTokenSet {
  if (!body.access_token) {
    throw new GoogleOAuthError('token_request_failed', 'Resposta do Google sem access_token.');
  }
  return {
    accessToken: body.access_token,
    ...(body.refresh_token ? { refreshToken: body.refresh_token } : {}),
    ...(body.expires_in !== undefined ? { expiresInSeconds: body.expires_in } : {}),
    ...(body.scope ? { scope: body.scope } : {}),
    ...(body.token_type ? { tokenType: body.token_type } : {}),
    ...(body.id_token ? { idToken: body.id_token } : {}),
  };
}

export interface GoogleOAuthClientOptions {
  config: GoogleOAuthSettings;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createGoogleOAuthClient(options: GoogleOAuthClientOptions): GoogleOAuthClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const { clientId, clientSecret, redirectUri } = options.config;

  function isConfigured(): boolean {
    return Boolean(clientId && clientSecret && redirectUri);
  }

  function requireClientCredentials(): { clientId: string; clientSecret: string } {
    if (!clientId || !clientSecret) {
      throw new GoogleOAuthError('not_configured', 'OAuth do Google não configurado no servidor.');
    }
    return { clientId, clientSecret };
  }

  function requireRedirectUri(override?: string): string {
    const uri = override ?? redirectUri;
    if (!uri) {
      throw new GoogleOAuthError('not_configured', 'OAuth do Google não configurado no servidor.');
    }
    return uri;
  }

  async function tokenRequest(params: Record<string, string>): Promise<GoogleTokenSet> {
    const config = requireClientCredentials();
    let response: Response;
    try {
      response = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          accept: 'application/json',
        },
        body: new URLSearchParams({
          ...params,
          client_id: config.clientId,
          client_secret: config.clientSecret,
        }).toString(),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new GoogleOAuthError('network_error', 'Não foi possível falar com o servidor de tokens do Google.');
    }
    const body = (await response.json().catch(() => ({}))) as TokenResponseBody;
    if (!response.ok || body.error) {
      const code = body.error === 'invalid_grant' ? 'invalid_grant' : 'token_request_failed';
      throw new GoogleOAuthError(code, body.error_description ?? `Google respondeu ${response.status}.`);
    }
    return toTokenSet(body);
  }

  return {
    isConfigured,

    buildAuthorizationUrl(input) {
      const config = requireClientCredentials();
      const targetRedirectUri = requireRedirectUri(input.redirectUri);
      const url = new URL(GOOGLE_AUTH_ENDPOINT);
      url.searchParams.set('client_id', config.clientId);
      url.searchParams.set('redirect_uri', targetRedirectUri);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('scope', (input.scopes ?? GOOGLE_OAUTH_SCOPES).join(' '));
      url.searchParams.set('state', input.state);
      url.searchParams.set('code_challenge', input.codeChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      url.searchParams.set('access_type', 'offline');
      url.searchParams.set('prompt', 'consent');
      url.searchParams.set('include_granted_scopes', 'true');
      return url.toString();
    },

    exchangeCode(input) {
      const targetRedirectUri = requireRedirectUri(input.redirectUri);
      return tokenRequest({
        grant_type: 'authorization_code',
        code: input.code,
        code_verifier: input.codeVerifier,
        redirect_uri: targetRedirectUri,
      });
    },

    refreshAccessToken(refreshToken) {
      return tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken });
    },

    async revokeToken(token) {
      let response: Response;
      try {
        response = await fetchImpl(GOOGLE_REVOKE_ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ token }).toString(),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new GoogleOAuthError('network_error', 'Não foi possível falar com o servidor de revogação do Google.');
      }
      if (!response.ok) {
        throw new GoogleOAuthError('token_request_failed', `Google respondeu ${response.status} ao revogar.`);
      }
    },

    async getUserInfo(accessToken) {
      let response: Response;
      try {
        response = await fetchImpl(GOOGLE_USERINFO_ENDPOINT, {
          headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new GoogleApiError('Falha de rede ao falar com o Google.', 0, 'network_error');
      }
      const body = (await response.json().catch(() => ({}))) as {
        sub?: string;
        email?: string;
        error?: { message?: string };
      };
      if (!response.ok) {
        throw new GoogleApiError(body.error?.message ?? `Google respondeu ${response.status}.`, response.status);
      }
      if (!body.sub) {
        throw new GoogleApiError('Resposta do userinfo sem sub.', response.status);
      }
      return { sub: body.sub, ...(body.email ? { email: body.email } : {}) };
    },
  };
}

interface SubscriptionsListResponse {
  nextPageToken?: string;
  items?: {
    snippet?: {
      title?: string;
      description?: string;
      resourceId?: { channelId?: string };
      thumbnails?: ThumbnailSet;
    };
  }[];
}

interface PlaylistsListResponse {
  nextPageToken?: string;
  items?: {
    id?: string;
    snippet?: { title?: string; description?: string; thumbnails?: ThumbnailSet };
    contentDetails?: { itemCount?: number };
  }[];
}

interface CaptionsListResponse {
  items?: {
    id?: string;
    snippet?: {
      language?: string;
      name?: string;
      trackKind?: string;
      isDraft?: boolean;
    };
  }[];
}

interface YouTubeErrorBody {
  error?: { message?: string; errors?: { reason?: string }[] };
}

export interface YouTubeApiClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createYouTubeApiClient(options: YouTubeApiClientOptions = {}): YouTubeApiClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;

  async function get<T>(
    accessToken: string,
    path: string,
    params: Record<string, string | number | undefined>,
  ): Promise<T> {
    const url = new URL(`${YOUTUBE_API_BASE}/${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
    }
    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new GoogleApiError('Falha de rede ao falar com o YouTube.', 0, 'network_error');
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as YouTubeErrorBody;
      const reason = (body.error?.errors ?? []).map((entry) => entry.reason).find(Boolean);
      throw new GoogleApiError(body.error?.message ?? `YouTube respondeu ${response.status}.`, response.status, reason);
    }
    return (await response.json()) as T;
  }

  return {
    async listSubscriptions(accessToken, listOptions) {
      const body = await get<SubscriptionsListResponse>(accessToken, 'subscriptions', {
        part: 'snippet',
        mine: 'true',
        maxResults: listOptions.limit,
        pageToken: listOptions.pageToken,
      });
      const items: YoutubeSubscription[] = [];
      for (const item of body.items ?? []) {
        const snippet = item.snippet ?? {};
        const channelId = snippet.resourceId?.channelId;
        if (!channelId) continue;
        const thumbnailUrl = pickThumbnailUrl(snippet.thumbnails);
        items.push({
          channelId,
          title: snippet.title ?? 'Canal',
          ...(snippet.description ? { description: snippet.description } : {}),
          ...(thumbnailUrl ? { thumbnailUrl } : {}),
        });
      }
      return { items, nextPageToken: body.nextPageToken ?? null };
    },

    async listPlaylists(accessToken, listOptions) {
      const body = await get<PlaylistsListResponse>(accessToken, 'playlists', {
        part: 'snippet,contentDetails',
        mine: 'true',
        maxResults: listOptions.limit,
        pageToken: listOptions.pageToken,
      });
      const items: YoutubePlaylist[] = [];
      for (const item of body.items ?? []) {
        if (!item.id) continue;
        const snippet = item.snippet ?? {};
        const thumbnailUrl = pickThumbnailUrl(snippet.thumbnails);
        items.push({
          id: item.id,
          title: snippet.title ?? 'Playlist',
          ...(snippet.description ? { description: snippet.description } : {}),
          itemCount: item.contentDetails?.itemCount ?? 0,
          ...(thumbnailUrl ? { thumbnailUrl } : {}),
        });
      }
      return { items, nextPageToken: body.nextPageToken ?? null };
    },

    async listCaptions(accessToken, videoId) {
      const url = new URL(`${YOUTUBE_GOOGLEAPIS_BASE}/captions`);
      url.searchParams.set('part', 'snippet');
      url.searchParams.set('videoId', videoId);
      let response: Response;
      try {
        response = await fetchImpl(url, {
          headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new GoogleApiError('Falha de rede ao falar com o YouTube.', 0, 'network_error');
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as YouTubeErrorBody;
        const reason = (body.error?.errors ?? []).map((entry) => entry.reason).find(Boolean);
        throw new GoogleApiError(body.error?.message ?? `YouTube respondeu ${response.status}.`, response.status, reason);
      }
      const body = (await response.json()) as CaptionsListResponse;
      const tracks: YoutubeCaptionTrack[] = [];
      for (const item of body.items ?? []) {
        if (!item.id) continue;
        const snippet = item.snippet;
        tracks.push({
          id: item.id,
          ...(snippet?.language ? { language: snippet.language } : {}),
          ...(snippet?.name ? { name: snippet.name } : {}),
          ...(snippet?.trackKind ? { trackKind: snippet.trackKind } : {}),
          ...(snippet?.isDraft !== undefined ? { isDraft: snippet.isDraft } : {}),
        });
      }
      return tracks;
    },

    async downloadCaption(accessToken, captionId) {
      const url = new URL(`${YOUTUBE_GOOGLEAPIS_BASE}/captions/${encodeURIComponent(captionId)}`);
      url.searchParams.set('tfmt', 'srt');
      let response: Response;
      try {
        response = await fetchImpl(url, {
          headers: { authorization: `Bearer ${accessToken}`, accept: 'text/plain, */*' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new GoogleApiError('Falha de rede ao falar com o YouTube.', 0, 'network_error');
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as YouTubeErrorBody;
        const reason = (body.error?.errors ?? []).map((entry) => entry.reason).find(Boolean);
        throw new GoogleApiError(body.error?.message ?? `YouTube respondeu ${response.status}.`, response.status, reason);
      }
      return response.text();
    },
  };
}
