import type { AiProviderId } from '@mind/core';
import type { AiSettings } from '../../config.js';
import { createOpenAiCompatibleProvider } from './openai-compatible.js';
import { createAnthropicProvider } from './anthropic.js';
import { createGeminiProvider } from './gemini.js';
import type { AiProvider } from './types.js';

export const AI_SETUP_HINT =
  'Configure pelo menos um provedor no servidor: OPENAI_API_KEY, ANTHROPIC_API_KEY ou GEMINI_API_KEY (veja services/api/.env.example). Chaves nunca vão para o app.';

export interface ResolvedProviderSettings {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

/**
 * Pick the provider to use: an explicitly forced one only if it has a key,
 * otherwise the first configured of openai → anthropic → gemini.
 * Pure and testable: no key means `null`, never a fake provider.
 */
export function resolveProviderSettings(settings: AiSettings): ResolvedProviderSettings | null {
  const openai = settings.openai;
  const anthropic = settings.anthropic;
  const gemini = settings.gemini;

  if (settings.forcedProvider) {
    const forced = settings.forcedProvider === 'openai_compatible' ? 'openai' : settings.forcedProvider;
    if (forced === 'openai' && openai) {
      return {
        provider: settings.forcedProvider,
        apiKey: openai.apiKey,
        model: openai.model,
        ...(openai.baseUrl ? { baseUrl: openai.baseUrl } : {}),
      };
    }
    if (forced === 'anthropic' && anthropic) {
      return { provider: 'anthropic', apiKey: anthropic.apiKey, model: anthropic.model };
    }
    if (forced === 'gemini' && gemini) {
      return { provider: 'gemini', apiKey: gemini.apiKey, model: gemini.model };
    }
    return null;
  }

  if (openai) {
    return {
      provider: 'openai',
      apiKey: openai.apiKey,
      model: openai.model,
      ...(openai.baseUrl ? { baseUrl: openai.baseUrl } : {}),
    };
  }
  if (anthropic) return { provider: 'anthropic', apiKey: anthropic.apiKey, model: anthropic.model };
  if (gemini) return { provider: 'gemini', apiKey: gemini.apiKey, model: gemini.model };
  return null;
}

export function createAiProvider(settings: AiSettings, deps: { fetchImpl?: typeof fetch } = {}): AiProvider | null {
  const resolved = resolveProviderSettings(settings);
  if (!resolved) return null;
  const fetchImpl = deps.fetchImpl ?? fetch;

  switch (resolved.provider) {
    case 'openai':
      return createOpenAiCompatibleProvider({ ...resolved, id: 'openai', fetchImpl });
    case 'openai_compatible':
      return createOpenAiCompatibleProvider({ ...resolved, id: 'openai_compatible', fetchImpl });
    case 'anthropic':
      return createAnthropicProvider({ ...resolved, fetchImpl });
    case 'gemini':
      return createGeminiProvider({ ...resolved, fetchImpl });
  }
}

export type { AiProvider } from './types.js';
export { AiProviderError } from './types.js';
