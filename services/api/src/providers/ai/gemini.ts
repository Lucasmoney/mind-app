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
      const isGemini3 = options.model.startsWith('gemini-3');
      const maxOutputTokens = isGemini3
        ? Math.max(request.maxOutputTokens ?? 2000, 8192)
        : (request.maxOutputTokens ?? 2000);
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
            maxOutputTokens,
            ...(request.json ? { responseMimeType: 'application/json' } : {}),
            ...(isGemini3 ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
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

export interface GeminiTranscriptSegment {
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface GeminiYoutubeTranscript {
  language: string;
  segments: GeminiTranscriptSegment[];
  model: string;
}

function parseGeminiTranscriptJson(rawText: string): { language: string; segments: GeminiTranscriptSegment[] } {
  const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const jsonSlice = start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonSlice);
  } catch {
    throw new AiProviderError('O Gemini retornou JSON inválido para a transcrição.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new AiProviderError('Formato de transcrição inválido retornado pelo Gemini.');
  }

  const record = parsed as { language?: unknown; segments?: unknown };
  const rawSegments = Array.isArray(record.segments) ? record.segments : [];
  const segments: GeminiTranscriptSegment[] = [];

  for (const item of rawSegments) {
    if (!item || typeof item !== 'object') continue;
    const seg = item as { startSeconds?: unknown; endSeconds?: unknown; text?: unknown };
    const text = typeof seg.text === 'string' ? seg.text.trim() : '';
    if (!text) continue;
    const startSeconds = Number(seg.startSeconds);
    if (!Number.isFinite(startSeconds) || startSeconds < 0) continue;
    const rawEnd = Number(seg.endSeconds);
    const endSeconds = Number.isFinite(rawEnd) ? Math.max(startSeconds, rawEnd) : startSeconds;
    segments.push({ startSeconds, endSeconds, text });
  }

  if (segments.length === 0) {
    throw new AiProviderError('A transcrição retornada pelo Gemini está vazia.');
  }

  segments.sort((a, b) => a.startSeconds - b.startSeconds);

  const language =
    typeof record.language === 'string' && record.language.trim() ? record.language.trim() : 'pt-BR';

  return { language, segments };
}

/** Transcribe a public YouTube video using Google's official Gemini Video Understanding API. */
export async function transcribeYoutubeWithGemini(options: {
  apiKey: string;
  model: string;
  youtubeId: string;
  title?: string;
  fetchImpl?: typeof fetch;
}): Promise<GeminiYoutubeTranscript> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.model)}:generateContent`;

  const data = await postJson(fetchImpl, url, {
    method: 'POST',
    headers: {
      'x-goog-api-key': options.apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { file_data: { file_uri: `https://www.youtube.com/watch?v=${options.youtubeId}` } },
            {
              text: 'Transcreva com fidelidade o conteúdo falado neste vídeo no idioma original (ou em português se falado em português), dividido em trechos cronológicos curtos com timestamps reais em segundos. Responda SOMENTE com JSON válido no formato: {"language":"pt-BR","segments":[{"startSeconds":0,"endSeconds":20,"text":"..."}]}',
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
        ...(options.model.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
      },
    }),
  }, 120_000);

  const parsed = data as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (parsed.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('');
  if (!text) {
    throw new AiProviderError('Resposta vazia do provedor de IA.');
  }

  const normalized = parseGeminiTranscriptJson(text);
  return {
    ...normalized,
    model: options.model,
  };
}
