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
  ai: AiSettings;
}

export const DEFAULT_MODELS = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-5',
  gemini: 'gemini-2.5-flash',
} as const;

/** Empty strings in `.env` mean "not configured", not "configured with ''". */
const optionalString = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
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
  AI_PROVIDER: z.enum(['openai', 'anthropic', 'gemini', 'openai_compatible']).optional(),
  OPENAI_API_KEY: optionalString,
  OPENAI_MODEL: optionalString,
  OPENAI_BASE_URL: optionalString,
  ANTHROPIC_API_KEY: optionalString,
  ANTHROPIC_MODEL: optionalString,
  GEMINI_API_KEY: optionalString,
  GOOGLE_API_KEY: optionalString,
  GEMINI_MODEL: optionalString,
});

export class ConfigError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Configuração de ambiente inválida: ${issues.join('; ')}`);
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
  }
  const data = parsed.data;

  // GOOGLE_API_KEY has precedence over GEMINI_API_KEY, per Google's docs.
  const geminiKey = data.GOOGLE_API_KEY ?? data.GEMINI_API_KEY;

  const ai: AiSettings = {
    ...(data.AI_PROVIDER ? { forcedProvider: data.AI_PROVIDER } : {}),
    ...(data.OPENAI_API_KEY
      ? {
          openai: {
            apiKey: data.OPENAI_API_KEY,
            model: data.OPENAI_MODEL ?? DEFAULT_MODELS.openai,
            ...(data.OPENAI_BASE_URL ? { baseUrl: data.OPENAI_BASE_URL } : {}),
          },
        }
      : {}),
    ...(data.ANTHROPIC_API_KEY
      ? {
          anthropic: {
            apiKey: data.ANTHROPIC_API_KEY,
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
    ai,
  };
}
