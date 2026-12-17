import { createHash, randomBytes } from 'node:crypto';
import type { GoogleOAuthSettings } from '../../config.js';
import { AppError, conflict, serviceUnavailable } from '../../lib/errors.js';
import {
  GoogleApiError,
  GoogleOAuthError,
  type GoogleOAuthClient,
  type GoogleTokenSet,
  type YouTubeApiClient,
} from './google.client.js';
import type { GoogleAccountRecord, GoogleRepository } from './google.repository.js';
import { TokenCipherError, type TokenCipher } from './token-cipher.js';

/**
 * Google/YouTube OAuth service.
 *
 * Flow: Authorization Code + PKCE (S256), `access_type=offline` and
 * `prompt=consent` so a refresh token is issued. The `state` is 32 random bytes,
 * single-use, expires in 10 minutes and is bound to the authenticated user in
 * the database; the callback consumes (deletes) it before exchanging the code.
 * `userId` never comes from the callback query string.
 */

export const GOOGLE_STATE_TTL_MS = 10 * 60 * 1000;
const REFRESH_SKEW_MS = 60_000;

export interface GoogleServiceDeps {
  repository: GoogleRepository;
  oauth: GoogleOAuthClient;
  youtube: YouTubeApiClient;
  cipher: TokenCipher;
  config: GoogleOAuthSettings;
  now?: () => Date;
}

export interface GoogleSetupRequirement {
  envVar: string;
  hint: string;
}

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  email?: string;
  scopes?: string[];
  expiresAt?: string | null;
  setupRequired?: GoogleSetupRequirement;
}

export interface CallbackResult {
  redirectUrl?: string;
  html?: string;
}

const CLIENT_ID_HINT: GoogleSetupRequirement = {
  envVar: 'GOOGLE_OAUTH_CLIENT_ID',
  hint: 'Crie um OAuth client do tipo "Web application" em https://console.cloud.google.com/apis/credentials e defina GOOGLE_OAUTH_CLIENT_ID.',
};
const CLIENT_SECRET_HINT: GoogleSetupRequirement = {
  envVar: 'GOOGLE_OAUTH_CLIENT_SECRET',
  hint: 'Copie o client secret do mesmo OAuth client para GOOGLE_OAUTH_CLIENT_SECRET (somente no servidor, nunca no app).',
};
const REDIRECT_URI_HINT: GoogleSetupRequirement = {
  envVar: 'GOOGLE_OAUTH_REDIRECT_URI',
  hint: 'Cadastre o redirect URI no OAuth client (ex.: http://localhost:3000/v1/google/callback) e defina GOOGLE_OAUTH_REDIRECT_URI.',
};
const TOKEN_KEY_HINT: GoogleSetupRequirement = {
  envVar: 'GOOGLE_TOKEN_ENCRYPTION_KEY',
  hint: 'Gere 32 bytes em hex com node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))" e defina GOOGLE_TOKEN_ENCRYPTION_KEY.',
};
const APP_REDIRECT_HINT: GoogleSetupRequirement = {
  envVar: 'APP_OAUTH_REDIRECT',
  hint: 'Defina o deep link do app que recebe o resultado do OAuth (ex.: mind://oauth/google).',
};

/** First missing setting, in the order the flow needs it. */
export function googleSetupRequirement(config: GoogleOAuthSettings): GoogleSetupRequirement | undefined {
  if (!config.clientId) return CLIENT_ID_HINT;
  if (!config.clientSecret) return CLIENT_SECRET_HINT;
  if (!config.redirectUri) return REDIRECT_URI_HINT;
  if (!config.tokenEncryptionKey) return TOKEN_KEY_HINT;
  if (!config.appRedirectUri) return APP_REDIRECT_HINT;
  return undefined;
}

function splitScopes(scope: string | null): string[] {
  return (scope ?? '').split(' ').filter(Boolean);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const REASON_MESSAGES: Record<string, string> = {
  access_denied: 'Você não autorizou o acesso ao Google/YouTube.',
  invalid_state: 'A sessão de autorização é inválida ou já foi usada. Tente conectar novamente.',
  state_expired: 'A sessão de autorização expirou. Tente conectar novamente.',
  missing_code: 'O Google não devolveu o código de autorização.',
  exchange_failed: 'Não foi possível concluir a autorização com o Google.',
  oauth_error: 'O Google recusou a autorização.',
  server_error: 'O servidor não está configurado para concluir a autorização.',
};

const FALLBACK_REASON_MESSAGE = 'O servidor não está configurado para concluir a autorização.';

function renderCallbackHtml(status: 'ok' | 'error', reason?: string): string {
  const title = status === 'ok' ? 'Google conectado' : 'Não foi possível conectar';
  const message =
    status === 'ok' ? 'Conta conectada. Você pode voltar ao app MIND.' : (REASON_MESSAGES[reason ?? ''] ?? FALLBACK_REASON_MESSAGE);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p></body></html>`;
}

export function createGoogleService(deps: GoogleServiceDeps) {
  const { repository, oauth, youtube, cipher, config } = deps;
  const now = deps.now ?? (() => new Date());

  function notConfigured(): AppError {
    const requirement = googleSetupRequirement(config);
    const setupHint = requirement ? `${requirement.envVar}: ${requirement.hint}` : 'Configuração do Google ausente.';
    return serviceUnavailable('google_not_configured', 'Integração com Google/YouTube não configurada no servidor.', {
      setupHint,
    });
  }

  function requireCipher(): void {
    if (!cipher.isConfigured()) throw notConfigured();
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
        error.statusCode > 0 ? `Google respondeu ${error.statusCode}` : 'Falha de rede ao falar com o Google';
      return new AppError(502, 'google_upstream_error', `${prefix}.`, {
        reason: error.reason ?? null,
      });
    }
    if (error instanceof GoogleOAuthError) {
      return new AppError(502, 'google_upstream_error', 'Falha ao falar com o Google.', { reason: error.code });
    }
    return new AppError(502, 'google_upstream_error', 'Falha inesperada ao falar com o Google.');
  }

  async function status(userId: string): Promise<GoogleStatus> {
    const setupRequired = googleSetupRequirement(config);
    const account = await repository.findAccountByUserId(userId);
    const connected = Boolean(account && (account.accessTokenEnc || account.refreshTokenEnc));
    return {
      configured: !setupRequired,
      connected,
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

  async function connect(userId: string): Promise<{ url: string }> {
    if (googleSetupRequirement(config)) throw notConfigured();
    await repository.deleteExpiredOAuthStates(now());

    const state = randomBytes(32).toString('base64url');
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

    await repository.createOAuthState({
      state,
      userId,
      codeVerifier,
      expiresAt: new Date(now().getTime() + GOOGLE_STATE_TTL_MS),
    });

    return { url: oauth.buildAuthorizationUrl({ state, codeChallenge }) };
  }

  function finish(resultStatus: 'ok' | 'error', reason?: string): CallbackResult {
    if (config.appRedirectUri) {
      try {
        const url = new URL(config.appRedirectUri);
        url.searchParams.set('status', resultStatus);
        if (resultStatus === 'error') url.searchParams.set('reason', reason ?? 'oauth_error');
        return { redirectUrl: url.toString() };
      } catch {
        // Invalid deep link: fall through to the HTML page instead of throwing.
      }
    }
    return { html: renderCallbackHtml(resultStatus, reason) };
  }

  async function callback(input: { code?: string; state?: string; error?: string }): Promise<CallbackResult> {
    // Single use: the row is deleted before anything else happens with it.
    const record = input.state ? await repository.consumeOAuthState(input.state) : null;

    if (input.error) {
      return finish('error', input.error === 'access_denied' ? 'access_denied' : 'oauth_error');
    }
    if (!record) return finish('error', 'invalid_state');
    if (record.expiresAt.getTime() <= now().getTime()) return finish('error', 'state_expired');
    if (!input.code) return finish('error', 'missing_code');
    if (!cipher.isConfigured()) return finish('error', 'server_error');

    try {
      const tokens = await oauth.exchangeCode({ code: input.code, codeVerifier: record.codeVerifier });
      // userinfo is best-effort: the tokens are what the integration needs.
      const userInfo = await oauth.getUserInfo(tokens.accessToken).catch(() => null);

      await repository.upsertAccount({
        userId: record.userId,
        ...(userInfo?.sub ? { googleUserId: userInfo.sub } : {}),
        ...(userInfo?.email ? { email: userInfo.email } : {}),
        accessTokenEnc: cipher.encrypt(tokens.accessToken),
        ...(tokens.refreshToken ? { refreshTokenEnc: cipher.encrypt(tokens.refreshToken) } : {}),
        ...(tokens.scope ? { scope: tokens.scope } : {}),
        ...(tokens.expiresInSeconds !== undefined
          ? { tokenExpiresAt: new Date(now().getTime() + tokens.expiresInSeconds * 1000) }
          : {}),
      });
      return finish('ok');
    } catch (error) {
      if (error instanceof GoogleOAuthError || error instanceof TokenCipherError) {
        return finish('error', 'exchange_failed');
      }
      throw error;
    }
  }

  async function requireAccount(userId: string): Promise<GoogleAccountRecord> {
    const account = await repository.findAccountByUserId(userId);
    if (!account || (!account.accessTokenEnc && !account.refreshTokenEnc)) {
      throw conflict(
        'google_not_connected',
        'Conecte sua conta do Google/YouTube primeiro (GET /v1/google/connect).',
      );
    }
    return account;
  }

  async function refreshAccount(account: GoogleAccountRecord): Promise<string> {
    requireCipher();
    const refreshToken = decryptOrNull(account.refreshTokenEnc);
    if (!refreshToken) {
      throw conflict('google_not_connected', 'Conexão com o Google indisponível. Conecte novamente.');
    }

    let tokens: GoogleTokenSet;
    try {
      tokens = await oauth.refreshAccessToken(refreshToken);
    } catch (error) {
      if (error instanceof GoogleOAuthError && error.code === 'invalid_grant') {
        // Google revoked the grant: the stored tokens are dead.
        await repository.deleteAccount(account.userId);
        throw conflict('google_not_connected', 'A autorização do Google expirou. Conecte novamente.');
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
      throw conflict('google_not_connected', 'Conexão com o Google indisponível. Conecte novamente.');
    }
    return accessToken;
  }

  async function ensureAccessToken(account: GoogleAccountRecord): Promise<string> {
    const accessToken = decryptOrNull(account.accessTokenEnc);
    const expiresAt = account.tokenExpiresAt?.getTime();
    const expired = expiresAt !== undefined && expiresAt <= now().getTime() + REFRESH_SKEW_MS;
    if (accessToken && !expired) return accessToken;
    return refreshAccount(account);
  }

  /** Runs a YouTube call, renewing once on a Google 401 before giving up with 502. */
  async function withAccessToken<T>(account: GoogleAccountRecord, call: (accessToken: string) => Promise<T>): Promise<T> {
    const accessToken = await ensureAccessToken(account);
    try {
      return await call(accessToken);
    } catch (error) {
      if (!(error instanceof GoogleApiError) || !error.isUnauthorized) throw error;
      const renewed = await refreshAccount(account);
      try {
        return await call(renewed);
      } catch (retryError) {
        throw upstreamError(retryError);
      }
    }
  }

  async function subscriptions(userId: string, query: { limit: number; pageToken?: string }) {
    const account = await requireAccount(userId);
    try {
      const page = await withAccessToken(account, (accessToken) =>
        youtube.listSubscriptions(accessToken, query),
      );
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

  async function disconnect(userId: string): Promise<void> {
    const account = await repository.findAccountByUserId(userId);
    if (!account) return;

    // Best-effort revocation: a Google outage must not keep the tokens stored.
    const token = decryptOrNull(account.refreshTokenEnc) ?? decryptOrNull(account.accessTokenEnc);
    if (token && oauth.isConfigured()) {
      try {
        await oauth.revokeToken(token);
      } catch {
        // Ignored on purpose: the local record is deleted below either way.
      }
    }
    await repository.deleteAccount(userId);
  }

  return { status, connect, callback, subscriptions, playlists, disconnect };
}

export type GoogleService = ReturnType<typeof createGoogleService>;
