import type { AiProviderId } from '@mind/core';
import { AiProviderError, postJson, type AiCompletion, type AiProvider } from './types.js';

/**
 * OpenAI Chat Completions format. Works for OpenAI itself and for any
 * OpenAI-compatible gateway (baseUrl is the only difference).
 */
export function createOpenAiCompatibleProvider(options: {
  apiKey: string;
  model: string;
  baseUrl?: string;
  id?: AiProviderId;
  fetchImpl?: typeof fetch;
}): AiProvider {
  const baseUrl = (options.baseUrl ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? fetch;
  const id = options.id ?? 'openai';

  return {
    id,
    model: options.model,
    async complete(request): Promise<AiCompletion> {
      const data = await postJson(fetchImpl, `${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${options.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: options.model,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.prompt },
          ],
          temperature: request.temperature ?? 0.4,
          max_completion_tokens: request.maxOutputTokens ?? 2000,
          ...(request.json ? { response_format: { type: 'json_object' } } : {}),
        }),
      });

      const parsed = data as {
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = parsed.choices?.[0]?.message?.content;
      if (!text) throw new AiProviderError('Resposta vazia do provedor de IA.');
      return {
        text,
        inputTokens: parsed.usage?.prompt_tokens ?? 0,
        outputTokens: parsed.usage?.completion_tokens ?? 0,
        provider: id,
        model: options.model,
      };
    },
  };
}
