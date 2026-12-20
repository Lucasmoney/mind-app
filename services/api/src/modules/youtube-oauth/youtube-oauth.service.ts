import { createHash, randomBytes } from 'node:crypto';
import { parseSubtitleText, type TranscriptSegment } from '@mind/core';
import type { GoogleOAuthSettings } from '../../config.js';
import { AppError, badRequest, conflict, forbidden, serviceUnavailable, unprocessable } from '../../lib/errors.js';
import {
  GoogleApiError,
  GoogleOAuthError,
  type GoogleOAuthClient,
  type GoogleTokenSet,
  type YouTubeApiClient,
  type YoutubeCaptionTrack,
} from '../google/google.client.js';
import { TokenCipherError, type TokenCipher } from '../google/token-cipher.js';
import type {
  YoutubeOAuthAccountRecord,
  YoutubeOAuthRepository,
} from './youtube-oauth.repository.js';

export const YOUTUBE_READONLY_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';
export const YOUTUBE_OAUTH_SCOPES = [YOUTUBE_READONLY_SCOPE] as const;
export const YOUTUBE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const REFRESH_SKEW_MS = 60_000;

export interface YoutubeOAuthSetupRequirement {
  envVar: string;
  hint: string;
}

export interface YoutubeOAuthStatus {
  configured: boolean;
  connected: boolean;
  scope: string;
  email?: string;
  scopes?: string[];
  expiresAt?: string | null;
  setupRequired?: YoutubeOAuthSetupRequirement;
}

export interface YoutubeOAuthServiceDeps {
  repository: YoutubeOAuthRepository;
  oauth: GoogleOAuthClient;
  youtube: YouTubeApiClient;
  cipher: TokenCipher;
  config: GoogleOAuthSettings;
  now?: () => Date;
}

const CLIENT_ID_HINT: YoutubeOAuthSetupRequirement = {
  envVar: 'GOOGLE_OAUTH_CLIENT_ID',
  hint: 'Defina GOOGLE_OAUTH_CLIENT_ID no servidor para habilitar o OAuth 2.0 do YouTube (escopo youtube.readonly).',
};
const CLIENT_SECRET_HINT: YoutubeOAuthSetupRequirement = {
  envVar: 'GOOGLE_OAUTH_CLIENT_SECRET',
  hint: 'Defina GOOGLE_OAUTH_CLIENT_SECRET no servidor (nunca exponha no cliente).',
};
const REDIRECT_URI_HINT: YoutubeOAuthSetupRequirement = {
  envVar: 'GOOGLE_OAUTH_REDIRECT_URI',
  hint: 'Defina GOOGLE_OAUTH_REDIRECT_URI no servidor (ou envie redirectUri autorizado).',
};
const TOKEN_KEY_HINT: YoutubeOAuthSetupRequirement = {
  envVar: 'GOOGLE_TOKEN_ENCRYPTION_KEY',
  hint: 'Defina GOOGLE_TOKEN_ENCRYPTION_KEY (64 chars hex / 32 bytes) para criptografar tokens com AES-256-GCM.',
};

export function youtubeOAuthSetupRequirement(
  config: GoogleOAuthSettings,
  redirectUriOverride?: string,
): YoutubeOAuthSetupRequirement | undefined {
  if (!config.clientId) return CLIENT_ID_HINT;
  if (!config.clientSecret) return CLIENT_SECRET_HINT;
  if (!(redirectUriOverride ?? config.redirectUri)) return REDIRECT_URI_HINT;
  if (!config.tokenEncryptionKey) return TOKEN_KEY_HINT;
  return undefined;
}

function splitScopes(scope: string | null | undefined): string[] {
  return (scope ?? '').split(' ').filter(Boolean);
}

function selectCaptionTrack(
  tracks: YoutubeCaptionTrack[],
  preferredLanguage?: string,
): YoutubeCaptionTrack | undefined {
  if (tracks.length === 0) return undefined;
  const nonDraft = tracks.filter((track) => !track.isDraft);
  const candidates = nonDraft.length > 0 ? nonDraft : tracks;

  if (preferredLanguage) {
    const pref = preferredLanguage.toLowerCase();
    const exactNonAsr = candidates.find(
      (track) => track.language?.toLowerCase() === pref && track.trackKind !== 'ASR',
    );
    if (exactNonAsr) return exactNonAsr;
    const exactAny = candidates.find((track) => track.language?.toLowerCase() === pref);
    if (exactAny) return exactAny;
    const prefixNonAsr = candidates.find(
      (track) => track.language?.toLowerCase().startsWith(pref) && track.trackKind !== 'ASR',
    );
    if (prefixNonAsr) return prefixNonAsr;
    const prefixAny = candidates.find((track) => track.language?.toLowerCase().startsWith(pref));
    if (prefixAny) return prefixAny;
  }

  return candidates.find((track) => track.trackKind !== 'ASR') ?? candidates[0];
}

export function createYoutubeOAuthService(deps: YoutubeOAuthServiceDeps) {
  const { repository, oauth, youtube, cipher, config } = deps;
  const now = deps.now ?? (() => new Date());

  function notConfigured(redirectUriOverride?: string): AppError {
    const requirement = youtubeOAuthSetupRequirement(config, redirectUriOverride);
    const setupHint = requirement
      ? `${requirement.envVar}: ${requirement.hint}`
      : 'Configuração de OAuth do YouTube ausente.';
    return serviceUnavailable(
      'youtube_oauth_not_configured',
      'Integração OAuth do YouTube não configurada no servidor.',
      { setupHint },
    );
  }

  function decryptOrNull(value: string | null): string | undefined {
    if (!value || !cipher.isConfigured()) return undefined;
    try {
      return cipher.decrypt(value);
    } catch (error) {
      if (error instanceof TokenCipherError) return undefined;
      throw error;
    }
  }

  function upstreamError(error: unknown): AppError {
    if (error instanceof AppError) return error;
    if (error instanceof GoogleApiError) {
      const prefix =
        error.statusCode > 0 ? `YouTube respondeu ${error.statusCode}` : 'Falha de rede ao falar com o YouTube';
      return new AppError(502, 'youtube_upstream_error', `${prefix}.`, {
        reason: error.reason ?? null,
      });
    }
    if (error instanceof GoogleOAuthError) {
      return new AppError(502, 'youtube_upstream_error', 'Falha ao falar com o Google OAuth.', {
        reason: error.code,
      });
    }
    return new AppError(502, 'youtube_upstream_error', 'Falha inesperada ao falar com o YouTube.');
  }

  async function status(userId: string): Promise<YoutubeOAuthStatus> {
    const setupRequired = youtubeOAuthSetupRequirement(config);
    const account = await repository.findAccountByUserId(userId);
    const connected = Boolean(account && (account.accessTokenEnc || account.refreshTokenEnc));

    return {
      configured: !setupRequired,
      connected,
      scope: YOUTUBE_READONLY_SCOPE,
      ...(connected && account
        ? {
            ...(account.email ? { email: account.email } : {}),
            scopes: splitScopes(account.scope),
            expiresAt: account.tokenExpiresAt ? account.tokenExpiresAt.toISOString() : null,
          }
        : {}),
      ...(setupRequired ? { setupRequired } : {}),
    };
  }

  async function authUrl(userId: string, input: { redirectUri?: string } = {}) {
    if (youtubeOAuthSetupRequirement(config, input.redirectUri)) {
      throw notConfigured(input.redirectUri);
    }
    await repository.deleteExpiredOAuthStates(now());

    const state = randomBytes(32).toString('base64url');
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
    const expiresAt = new Date(now().getTime() + YOUTUBE_OAUTH_STATE_TTL_MS);

    await repository.createOAuthState({
      state,
      userId,
      codeVerifier,
      expiresAt,
    });

    return {
      url: oauth.buildAuthorizationUrl({
        state,
        codeChallenge,
        scopes: YOUTUBE_OAUTH_SCOPES,
        ...(input.redirectUri ? { redirectUri: input.redirectUri } : {}),
      }),
      state,
      scopes: [...YOUTUBE_OAUTH_SCOPES],
      expiresAt: expiresAt.toISOString(),
    };
  }

  async function exchange(
    userId: string,
    input: { code: string; state: string; redirectUri?: string },
  ) {
    if (youtubeOAuthSetupRequirement(config, input.redirectUri) || !cipher.isConfigured()) {
      throw notConfigured(input.redirectUri);
    }

    const record = await repository.consumeOAuthState(input.state);
    if (!record) {
      throw badRequest('Estado de autorização inválido ou já utilizado.', { reason: 'invalid_state' });
    }
    if (record.userId !== userId) {
      throw forbidden('Estado de autorização não pertence à sessão atual.');
    }
    if (record.expiresAt.getTime() <= now().getTime()) {
      throw badRequest('Estado de autorização expirado. Gere uma nova URL de conexão.', {
        reason: 'state_expired',
      });
    }

    let tokens: GoogleTokenSet;
    try {
      tokens = await oauth.exchangeCode({
        code: input.code,
        codeVerifier: record.codeVerifier,
        ...(input.redirectUri ? { redirectUri: input.redirectUri } : {}),
      });
    } catch (error) {
      if (error instanceof GoogleOAuthError && error.code === 'invalid_grant') {
        throw badRequest('Código de autorização inválido ou expirado.', { reason: 'invalid_grant' });
      }
      throw upstreamError(error);
    }

    const userInfo = await oauth.getUserInfo(tokens.accessToken).catch(() => null);
    const expiresAt =
      tokens.expiresInSeconds !== undefined
        ? new Date(now().getTime() + tokens.expiresInSeconds * 1000)
        : undefined;
    const scope = tokens.scope ?? YOUTUBE_READONLY_SCOPE;

    await repository.upsertAccount({
      userId,
      ...(userInfo?.sub ? { googleUserId: userInfo.sub } : {}),
      ...(userInfo?.email ? { email: userInfo.email } : {}),
      accessTokenEnc: cipher.encrypt(tokens.accessToken),
      ...(tokens.refreshToken ? { refreshTokenEnc: cipher.encrypt(tokens.refreshToken) } : {}),
      scope,
      ...(expiresAt ? { tokenExpiresAt: expiresAt } : {}),
    });

    return {
      connected: true,
      ...(userInfo?.email ? { email: userInfo.email } : {}),
      scopes: splitScopes(scope),
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
    };
  }

  async function requireAccount(userId: string): Promise<YoutubeOAuthAccountRecord> {
    const account = await repository.findAccountByUserId(userId);
    if (!account || (!account.accessTokenEnc && !account.refreshTokenEnc)) {
      throw conflict(
        'youtube_not_connected',
        'Conecte sua conta do YouTube primeiro (GET /v1/integrations/youtube/auth-url).',
      );
    }
    return account;
  }

  async function refreshAccount(account: YoutubeOAuthAccountRecord): Promise<string> {
    if (!cipher.isConfigured()) throw notConfigured();
    const refreshToken = decryptOrNull(account.refreshTokenEnc);
    if (!refreshToken) {
      throw conflict('youtube_not_connected', 'Conexão com o YouTube indisponível. Conecte novamente.');
    }

    let tokens: GoogleTokenSet;
    try {
      tokens = await oauth.refreshAccessToken(refreshToken);
    } catch (error) {
      if (error instanceof GoogleOAuthError && error.code === 'invalid_grant') {
        await repository.deleteAccount(account.userId);
        throw conflict('youtube_not_connected', 'A autorização do YouTube expirou. Conecte novamente.');
      }
      throw upstreamError(error);
    }

    const updated = await repository.updateAccountTokens(account.userId, {
      accessTokenEnc: cipher.encrypt(tokens.accessToken),
      ...(tokens.refreshToken ? { refreshTokenEnc: cipher.encrypt(tokens.refreshToken) } : {}),
      ...(tokens.scope ? { scope: tokens.scope } : {}),
      tokenExpiresAt:
        tokens.expiresInSeconds !== undefined ? new Date(now().getTime() + tokens.expiresInSeconds * 1000) : null,
    });

    const accessToken = decryptOrNull(updated.accessTokenEnc);
    if (!accessToken) {
      throw conflict('youtube_not_connected', 'Conexão com o YouTube indisponível. Conecte novamente.');
    }
    return accessToken;
  }

  async function ensureAccessToken(account: YoutubeOAuthAccountRecord): Promise<string> {
    const accessToken = decryptOrNull(account.accessTokenEnc);
    const expiresAt = account.tokenExpiresAt?.getTime();
    const expired = expiresAt !== undefined && expiresAt <= now().getTime() + REFRESH_SKEW_MS;
    if (accessToken && !expired) return accessToken;
    return refreshAccount(account);
  }

  async function withAccessToken<T>(
    account: YoutubeOAuthAccountRecord,
    call: (accessToken: string) => Promise<T>,
  ): Promise<T> {
    const accessToken = await ensureAccessToken(account);
    try {
      return await call(accessToken);
    } catch (error) {
      if (!(error instanceof GoogleApiError) || !error.isUnauthorized) throw error;
      const renewed = await refreshAccount(account);
      try {
        return await call(renewed);
      } catch (retryError) {
        if (retryError instanceof GoogleApiError && !retryError.isUnauthorized) {
          throw retryError;
        }
        throw upstreamError(retryError);
      }
    }
  }

  async function disconnect(userId: string) {
    const account = await repository.findAccountByUserId(userId);
    if (!account) return { disconnected: true };

    const token = decryptOrNull(account.refreshTokenEnc) ?? decryptOrNull(account.accessTokenEnc);
    if (token && oauth.isConfigured()) {
      try {
        await oauth.revokeToken(token);
      } catch {
        // Best-effort revocation; local tokens are always deleted.
      }
    }
    await repository.deleteAccount(userId);
    return { disconnected: true };
  }

  async function subscriptions(userId: string, query: { limit: number; pageToken?: string }) {
    const account = await requireAccount(userId);
    try {
      const page = await withAccessToken(account, (accessToken) => youtube.listSubscriptions(accessToken, query));
      return { items: page.items, nextPageToken: page.nextPageToken };
    } catch (error) {
      if (error instanceof GoogleApiError) throw upstreamError(error);
      throw error;
    }
  }

  async function playlists(userId: string, query: { limit: number; pageToken?: string }) {
    const account = await requireAccount(userId);
    try {
      const page = await withAccessToken(account, (accessToken) => youtube.listPlaylists(accessToken, query));
      return { items: page.items, nextPageToken: page.nextPageToken };
    } catch (error) {
      if (error instanceof GoogleApiError) throw upstreamError(error);
      throw error;
    }
  }

  async function captions(
    userId: string,
    input: { videoId: string; language?: string },
  ): Promise<{
    videoId: string;
    language: string | null;
    source: 'youtube_official_oauth';
    segments: TranscriptSegment[];
  }> {
    const account = await repository.findAccountByUserId(userId);
    if (!account || (!account.accessTokenEnc && !account.refreshTokenEnc)) {
      throw new AppError(
        400,
        'youtube_not_connected',
        'Conecte sua conta Google/YouTube primeiro (GET /v1/integrations/youtube/auth-url).',
      );
    }

    if (!youtube.listCaptions || !youtube.downloadCaption) {
      throw serviceUnavailable('youtube_captions_unsupported', 'Cliente YouTube sem suporte a legendas.');
    }

    const video = (await repository.findVideoByIdOrYoutubeId?.(input.videoId)) ?? null;
    const youtubeVideoId = video?.youtubeId ?? input.videoId;

    let result: { track: YoutubeCaptionTrack; srt: string };
    try {
      result = await withAccessToken(account, async (accessToken) => {
        const tracks = await youtube.listCaptions!(accessToken, youtubeVideoId);
        const track = selectCaptionTrack(tracks, input.language);
        if (!track) {
          throw new AppError(404, 'captions_not_found', 'Nenhuma faixa de legenda encontrada para este vídeo.');
        }
        const srt = await youtube.downloadCaption!(accessToken, track.id);
        return { track, srt };
      });
    } catch (error) {
      if (error instanceof AppError && error.code === 'youtube_not_connected') {
        throw new AppError(400, 'youtube_not_connected', error.message);
      }
      if (error instanceof GoogleApiError) {
        if (error.statusCode === 403) {
          throw unprocessable(
            'captions_forbidden_third_party',
            'A API oficial do YouTube libera download automático de legendas apenas para vídeos do próprio canal conectado. Para vídeos de terceiros, cole a transcrição ou importe um arquivo SRT/VTT.',
          );
        }
        if (error.statusCode === 404) {
          throw new AppError(404, 'captions_not_found', 'Nenhuma faixa de legenda encontrada para este vídeo.');
        }
        throw upstreamError(error);
      }
      throw error;
    }

    const parsed = parseSubtitleText(result.srt);
    if (!parsed || parsed.segments.length === 0) {
      throw new AppError(422, 'captions_not_found', 'A faixa de legenda oficial retornou vazia ou inválida.');
    }

    const language = result.track.language ?? input.language ?? null;

    if (video && repository.upsertOfficialTranscript) {
      await repository.upsertOfficialTranscript({
        userId,
        videoId: video.id,
        language,
        segments: parsed.segments,
      });
    }

    return {
      videoId: input.videoId,
      language,
      source: 'youtube_official_oauth',
      segments: parsed.segments,
    };
  }

  return { status, authUrl, exchange, disconnect, subscriptions, playlists, captions };
}

export type YoutubeOAuthService = ReturnType<typeof createYoutubeOAuthService>;
