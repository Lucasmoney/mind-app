import { AiProviderError, postJson, type AiCompletion, type AiProvider } from './types.js';

/** Google Gemini generateContent API. */
export function createGeminiProvider(options: {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
}): AiProvider {
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    id: 'gemini',
    model: options.model,
    async complete(request): Promise<AiCompletion> {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.model)}:generateContent`;
      const data = await postJson(fetchImpl, url, {
        method: 'POST',
        headers: {
          'x-goog-api-key': options.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: 'user', parts: [{ text: request.prompt }] }],
          generationConfig: {
            temperature: request.temperature ?? 0.4,
            maxOutputTokens: request.maxOutputTokens ?? 2000,
            ...(request.json ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });

      const parsed = data as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const text = (parsed.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? '')
        .join('');
      if (!text) throw new AiProviderError('Resposta vazia do provedor de IA.');
      return {
        text,
        inputTokens: parsed.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: parsed.usageMetadata?.candidatesTokenCount ?? 0,
        provider: 'gemini',
        model: options.model,
      };
    },
  };
}
