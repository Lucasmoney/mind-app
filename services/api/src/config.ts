import { z } from 'zod';
import type { AiProviderId } from '@mind/core';

/**
 * Centralised environment configuration.
 *
 * Every process reads configuration from here; no module touches
 * `process.env` directly. Secrets are never logged or returned to clients.
 */

export interface AiProviderSettings {
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface AiSettings {
  /** When set, only this provider is used (if it has a key). */
  forcedProvider?: AiProviderId;
  openai?: AiProviderSettings;
  anthropic?: AiProviderSettings;
  gemini?: AiProviderSettings;
}

export interface GoogleOAuthSettings {
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  /** 32-byte key in hex (64 chars) for AES-256-GCM token encryption. */
  tokenEncryptionKey?: string;
  /** Deep link the browser callback redirects to (`mind://oauth/google`). */
  appRedirectUri?: string;
}

export interface SupabaseSettings {
  url?: string;
  anonKey?: string;
  serviceRoleKey?: string;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  host: string;
  corsOrigin: string;
  databaseUrl: string;
  jwt: {
    accessSecret: string;
    accessTtlSeconds: number;
    refreshTtlDays: number;
  };
  youtube: { apiKey?: string };
  googleOAuth: GoogleOAuthSettings;
  supabase: SupabaseSettings;
  ai: AiSettings;
}

export const DEFAULT_MODELS = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-5',
  gemini: 'gemini-3-flash-preview',
} as const;

/** Empty strings in `.env` mean "not configured", not "configured with ''". */
const optionalString = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  });

/** Optional 32-byte key in hex; validated only when present. */
const optionalEncryptionKey = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  })
  .refine((value) => value === undefined || /^[0-9a-fA-F]{64}$/.test(value), {
    message:
      'GOOGLE_TOKEN_ENCRYPTION_KEY precisa ter 64 caracteres hex (32 bytes). Gere com: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
  });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().default('*'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória.'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET precisa ter no mínimo 32 caracteres (use: openssl rand -hex 32).'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  YOUTUBE_API_KEY: optionalString,
  GOOGLE_OAUTH_CLIENT_ID: optionalString,
  GOOGLE_OAUTH_CLIENT_SECRET: optionalString,
  GOOGLE_OAUTH_REDIRECT_URI: optionalString,
  GOOGLE_TOKEN_ENCRYPTION_KEY: optionalEncryptionKey,
  APP_OAUTH_REDIRECT: optionalString,
  AI_PROVIDER: z.enum(['openai', 'anthropic', 'gemini', 'openai_compatible']).optional(),
  AI_PROVIDER_API_KEY: optionalString,
  OPENAI_API_KEY: optionalString,
  OPENAI_MODEL: optionalString,
  OPENAI_BASE_URL: optionalString,
  ANTHROPIC_API_KEY: optionalString,
  ANTHROPIC_MODEL: optionalString,
  GEMINI_API_KEY: optionalString,
  GOOGLE_API_KEY: optionalString,
  GEMINI_MODEL: optionalString,
  SUPABASE_URL: optionalString,
  SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
});

export class ConfigError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Configuração de ambiente inválida: ${issues.join('; ')}`);
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

function inferProviderFromKey(apiKey: string): AiProviderId {
  if (apiKey.startsWith('AIza')) return 'gemini';
  if (apiKey.startsWith('sk-ant-')) return 'anthropic';
  return 'openai';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
  }
  const data = parsed.data;

  const fallbackProvider =
    data.AI_PROVIDER ?? (data.AI_PROVIDER_API_KEY ? inferProviderFromKey(data.AI_PROVIDER_API_KEY) : undefined);

  const openaiKey =
    data.OPENAI_API_KEY ??
    ((fallbackProvider === 'openai' || fallbackProvider === 'openai_compatible') ? data.AI_PROVIDER_API_KEY : undefined);

  const anthropicKey =
    data.ANTHROPIC_API_KEY ?? (fallbackProvider === 'anthropic' ? data.AI_PROVIDER_API_KEY : undefined);

  // GOOGLE_API_KEY has precedence over GEMINI_API_KEY, per Google's docs.
  const geminiKey =
    data.GOOGLE_API_KEY ??
    data.GEMINI_API_KEY ??
    (fallbackProvider === 'gemini' ? data.AI_PROVIDER_API_KEY : undefined);

  const ai: AiSettings = {
    ...(data.AI_PROVIDER ? { forcedProvider: data.AI_PROVIDER } : {}),
    ...(openaiKey
      ? {
          openai: {
            apiKey: openaiKey,
            model: data.OPENAI_MODEL ?? DEFAULT_MODELS.openai,
            ...(data.OPENAI_BASE_URL ? { baseUrl: data.OPENAI_BASE_URL } : {}),
          },
        }
      : {}),
    ...(anthropicKey
      ? {
          anthropic: {
            apiKey: anthropicKey,
            model: data.ANTHROPIC_MODEL ?? DEFAULT_MODELS.anthropic,
          },
        }
      : {}),
    ...(geminiKey
      ? { gemini: { apiKey: geminiKey, model: data.GEMINI_MODEL ?? DEFAULT_MODELS.gemini } }
      : {}),
  };

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    host: data.HOST,
    corsOrigin: data.CORS_ORIGIN,
    databaseUrl: data.DATABASE_URL,
    jwt: {
      accessSecret: data.JWT_ACCESS_SECRET,
      accessTtlSeconds: data.ACCESS_TOKEN_TTL_SECONDS,
      refreshTtlDays: data.REFRESH_TOKEN_TTL_DAYS,
    },
    youtube: data.YOUTUBE_API_KEY ? { apiKey: data.YOUTUBE_API_KEY } : {},
    googleOAuth: {
      ...(data.GOOGLE_OAUTH_CLIENT_ID ? { clientId: data.GOOGLE_OAUTH_CLIENT_ID } : {}),
      ...(data.GOOGLE_OAUTH_CLIENT_SECRET ? { clientSecret: data.GOOGLE_OAUTH_CLIENT_SECRET } : {}),
      ...(data.GOOGLE_OAUTH_REDIRECT_URI ? { redirectUri: data.GOOGLE_OAUTH_REDIRECT_URI } : {}),
      ...(data.GOOGLE_TOKEN_ENCRYPTION_KEY ? { tokenEncryptionKey: data.GOOGLE_TOKEN_ENCRYPTION_KEY } : {}),
      ...(data.APP_OAUTH_REDIRECT ? { appRedirectUri: data.APP_OAUTH_REDIRECT } : {}),
    },
    supabase: {
      ...(data.SUPABASE_URL ? { url: data.SUPABASE_URL } : {}),
      ...(data.SUPABASE_ANON_KEY ? { anonKey: data.SUPABASE_ANON_KEY } : {}),
      ...(data.SUPABASE_SERVICE_ROLE_KEY ? { serviceRoleKey: data.SUPABASE_SERVICE_ROLE_KEY } : {}),
    },
    ai,
  };
}
