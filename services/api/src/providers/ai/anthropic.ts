import { AiProviderError, postJson, type AiCompletion, type AiProvider } from './types.js';

/** Anthropic Messages API. The key stays on the server. */
export function createAnthropicProvider(options: {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
}): AiProvider {
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    id: 'anthropic',
    model: options.model,
    async complete(request): Promise<AiCompletion> {
      const data = await postJson(fetchImpl, 'https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': options.apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: options.model,
          max_tokens: request.maxOutputTokens ?? 2000,
          temperature: request.temperature ?? 0.4,
          system: request.system,
          messages: [{ role: 'user', content: request.prompt }],
        }),
      });

      const parsed = data as {
        content?: { type?: string; text?: string }[];
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const text = (parsed.content ?? [])
        .filter((block) => block.type === 'text')
        .map((block) => block.text ?? '')
        .join('');
      if (!text) throw new AiProviderError('Resposta vazia do provedor de IA.');
      return {
        text,
        inputTokens: parsed.usage?.input_tokens ?? 0,
        outputTokens: parsed.usage?.output_tokens ?? 0,
        provider: 'anthropic',
        model: options.model,
      };
    },
  };
}
