import {
  aiFailure,
  localApplyToday,
  localChat,
  localCompare,
  localExplain,
  localMindMap,
  localQuiz,
  localSummary,
  parseApplyTodayPlan,
  parseChatAnswer,
  parseCompareResult,
  parseMindMapDraft,
  parseQuizDraft,
  parseSummaryContent,
  transcriptIsUsable,
  type AiFailure,
  type AiResult,
  type ApplyTodayPlan,
  type ChatAnswer,
  type CompareResult,
  type MindMapDraft,
  type QuizDraft,
  type SummaryContent,
  type SummaryMode,
  type Transcript,
} from '@mind/core';
import { ApiError, apiRequest, getAccessToken, getIsApiConfigured } from '@/services/apiClient';
import {
  METADATA_LIMITATION_WARNING,
  TRANSCRIPT_SOURCE_BADGE,
  localMetadataApplyToday,
  localMetadataChat,
  localMetadataExplain,
  localMetadataMindMap,
  localMetadataQuiz,
  localMetadataSummary,
  type AiVideoContext,
} from './metadataFallback';

/**
 * One AI facade for the app.
 *
 * - With the API configured and an authenticated session, it calls the MIND
 *   backend (which holds provider keys and persists results).
 * - Offline, unauthenticated, or without a configured provider, it falls back
 *   to the honest local extractive engine (when a transcript is present) or
 *   to explicit metadata-only analysis (when only title/description exist).
 * - Never pretends to have analyzed a full video without a transcript.
 */

export type AiMode = 'api' | 'local_extractive';
export type AiSourceBasis = 'transcript' | 'metadata_only';

export interface AiSuccess<T> {
  ok: true;
  value: T;
  mode: AiMode;
  notice: string;
  grounding: AiSourceBasis;
  sourceBasis: AiSourceBasis;
  provider?: string;
  model?: string;
}

export type AiOutcome<T> = AiSuccess<T> | { ok: false; error: AiFailure };

export interface AiProvidersStatus {
  configured: boolean;
  forcedProvider: string | null;
  activeProvider: { id: string; model: string } | null;
  providers: {
    id: 'openai' | 'anthropic' | 'gemini';
    configured: boolean;
    model: string;
    baseUrl?: string;
  }[];
  setupRequired: {
    integration: string;
    envVars: string[];
    hint: string;
  } | null;
  usage: {
    today: { requests: number; inputTokens: number; outputTokens: number };
    byProvider: {
      provider: string;
      model: string;
      requests: number;
      inputTokens: number;
      outputTokens: number;
    }[];
  };
}

export { METADATA_LIMITATION_WARNING, TRANSCRIPT_SOURCE_BADGE, type AiVideoContext };

const LOCAL_TRANSCRIPT_NOTICE =
  'Modo local (extrativo): o conteúdo foi organizado a partir da transcrição fornecida, sem modelo generativo.';
const API_TRANSCRIPT_NOTICE = 'Gerado pelo Mind AI a partir da transcrição fornecida.';

function unavailable(): AiOutcome<never> {
  return {
    ok: false,
    error: aiFailure(
      'transcript_unavailable',
      'Não há transcrição nem metadados suficientes para analisar este vídeo.',
      false,
      'Importe um arquivo SRT/VTT, cole a transcrição ou use a análise limitada aos metadados públicos.',
    ),
  };
}

function shouldFallbackToLocal(error: unknown): boolean {
  if (error instanceof ApiError) {
    // 0: api_not_configured, 401: not signed in, 404: local/RSS video not stored on server yet, 503: provider_not_configured
    return error.status === 0 || error.status === 401 || error.status === 404 || error.status === 503;
  }
  // Network offline / fetch failure (TypeError, AbortError)
  return true;
}

function apiFailure(error: unknown): AiFailure {
  if (error instanceof ApiError) {
    if (error.status === 503) {
      return aiFailure(
        'provider_not_configured',
        error.message,
        false,
        error.setupHint ?? 'Configure um provedor de IA no backend (services/api/.env).',
      );
    }
    if (error.status === 429) return aiFailure('rate_limited', 'Muitas solicitações. Tente em instantes.', true);
    if (error.status === 0) {
      return aiFailure(
        'provider_not_configured',
        'API do MIND não configurada; usando o modo local.',
        false,
        error.setupHint,
      );
    }
    return aiFailure('upstream_error', error.message, error.status >= 500);
  }
  return aiFailure('upstream_error', 'Falha inesperada ao falar com o Mind AI.', true);
}

async function canUseApi(): Promise<boolean> {
  if (!getIsApiConfigured()) return false;
  const token = await getAccessToken();
  return Boolean(token);
}

async function callApi<T>(path: string, body: unknown, requireAuth = true): Promise<T> {
  const token = await getAccessToken();
  const useAuth = requireAuth ? true : Boolean(token);
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body), auth: useAuth });
}

function buildVideoMeta(context?: AiVideoContext) {
  if (!context) return undefined;
  const title = context.title.trim().slice(0, 300);
  if (!title) return undefined;
  const channelName = context.channelName.trim().slice(0, 200);
  const durationSeconds =
    typeof context.durationSeconds === 'number' && Number.isFinite(context.durationSeconds)
      ? Math.min(86_400, Math.max(0, Math.round(context.durationSeconds)))
      : undefined;
  return {
    title,
    ...(channelName ? { channelName } : {}),
    ...(context.description !== undefined ? { description: context.description.slice(0, 10_000) } : {}),
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
  };
}

function localSuccess<T>(value: T, basis: AiSourceBasis): AiSuccess<T> {
  return {
    ok: true,
    value,
    mode: 'local_extractive',
    grounding: basis,
    sourceBasis: basis,
    notice: basis === 'metadata_only' ? METADATA_LIMITATION_WARNING : LOCAL_TRANSCRIPT_NOTICE,
  };
}

function formatProviderName(provider?: string, model?: string): string {
  if (provider === 'openai') return 'OpenAI';
  if (provider === 'anthropic') return 'Anthropic';
  if (provider === 'gemini' || (!provider && model?.toLowerCase().includes('gemini'))) return 'Gemini';
  if (provider && provider.trim()) return provider.trim();
  return 'Gemini';
}

function apiSuccess<T>(
  value: T,
  basis: AiSourceBasis,
  meta?: { provider?: string; model?: string },
): AiSuccess<T> {
  const provider = meta?.provider?.trim() || undefined;
  const model = meta?.model?.trim() || undefined;
  const providerName = formatProviderName(provider, model);
  const modelSuffix = model ? ` (${model})` : '';
  const notice =
    basis === 'metadata_only'
      ? `Gerado com ${providerName}${modelSuffix} · análise limitada aos metadados.`
      : `Gerado com ${providerName}${modelSuffix} a partir da transcrição.`;

  return {
    ok: true,
    value,
    mode: 'api',
    grounding: basis,
    sourceBasis: basis,
    notice,
    ...(provider ? { provider } : {}),
    ...(model ? { model } : {}),
  };
}

function extractModelMeta(raw: { provider?: unknown; model?: unknown }): { provider?: string; model?: string } {
  const provider = typeof raw.provider === 'string' && raw.provider.trim() ? raw.provider.trim() : undefined;
  const model = typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : undefined;
  return {
    ...(provider ? { provider } : {}),
    ...(model ? { model } : {}),
  };
}

function extractBasis(raw: { sourceBasis?: string; grounding?: string }, hasTranscript: boolean): AiSourceBasis {
  if (raw.sourceBasis === 'metadata_only' || raw.grounding === 'metadata_only') return 'metadata_only';
  if (raw.sourceBasis === 'transcript' || raw.grounding === 'transcript') return 'transcript';
  return hasTranscript ? 'transcript' : 'metadata_only';
}

export async function fetchAiProvidersStatus(): Promise<
  { ok: true; value: AiProvidersStatus } | { ok: false; reason: 'not_configured' | 'unauthenticated' | 'error'; message: string }
> {
  if (!getIsApiConfigured()) {
    return { ok: false, reason: 'not_configured', message: 'Servidor não configurado. Defina a URL em Servidor MIND acima.' };
  }
  const token = await getAccessToken();
  if (!token) {
    return { ok: false, reason: 'unauthenticated', message: 'Entre em uma conta online para consultar o status ao vivo dos provedores.' };
  }
  try {
    const data = await apiRequest<AiProvidersStatus>('/v1/ai/providers/status');
    return { ok: true, value: data };
  } catch (error) {
    return {
      ok: false,
      reason: 'error',
      message: error instanceof Error ? error.message : 'Não foi possível consultar os provedores de IA.',
    };
  }
}

export async function aiSummary(
  transcript: Transcript | null | undefined,
  mode: SummaryMode,
  videoId?: string,
  video?: AiVideoContext,
): Promise<AiOutcome<SummaryContent>> {
  const usable = transcriptIsUsable(transcript);
  const resolvedId = transcript?.videoId ?? videoId ?? video?.id;
  if (!usable && !video && (!resolvedId || !getIsApiConfigured())) return unavailable();

  if (resolvedId && getIsApiConfigured()) {
    try {
      const videoMeta = buildVideoMeta(video);
      const raw = await callApi<{
        content?: unknown;
        grounding?: string;
        sourceBasis?: string;
        provider?: string;
        model?: string;
      }>(
        '/v1/ai/summary',
        {
          videoId: resolvedId,
          mode,
          ...(usable ? { transcript } : {}),
          ...(videoMeta ? { videoMeta } : {}),
        },
        false,
      );
      const parsed = parseSummaryContent(raw.content);
      if (!parsed.ok) {
        return { ok: false, error: aiFailure('invalid_model_output', 'O Mind AI devolveu um resumo inválido.', true) };
      }
      return apiSuccess(parsed.value, extractBasis(raw, usable), extractModelMeta(raw));
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }

  if (usable) return localSuccess(localSummary(transcript, mode), 'transcript');
  if (video) return localSuccess(localMetadataSummary(video, mode), 'metadata_only');
  return unavailable();
}

export async function aiMindMap(
  transcript: Transcript | null | undefined,
  videoId?: string,
  video?: AiVideoContext,
): Promise<AiOutcome<MindMapDraft>> {
  const usable = transcriptIsUsable(transcript);
  const resolvedId = transcript?.videoId ?? videoId ?? video?.id;
  if (!usable && !video && (!resolvedId || !getIsApiConfigured())) return unavailable();

  if (resolvedId && getIsApiConfigured()) {
    try {
      const videoMeta = buildVideoMeta(video);
      const raw = await callApi<{
        nodes?: unknown;
        sourceBasis?: string;
        grounding?: string;
        provider?: string;
        model?: string;
      }>(
        '/v1/ai/mindmap',
        {
          videoId: resolvedId,
          ...(usable ? { transcript } : {}),
          ...(videoMeta ? { videoMeta } : {}),
        },
        false,
      );
      const parsed = parseMindMapDraft(raw);
      if (!parsed.ok) {
        return { ok: false, error: aiFailure('invalid_model_output', 'Mapa mental inválido.', true) };
      }
      const noteById = new Map<string, string>();
      if (Array.isArray(raw.nodes)) {
        for (const item of raw.nodes) {
          if (item && typeof item === 'object') {
            const rec = item as { id?: unknown; note?: unknown };
            const id = typeof rec.id === 'string' ? rec.id.trim() : '';
            const note = typeof rec.note === 'string' ? rec.note.trim() : '';
            if (id && note) noteById.set(id, note);
          }
        }
      }
      const enrichedDraft: MindMapDraft = {
        ...parsed.value,
        nodes: parsed.value.nodes.map((node) => {
          const note = noteById.get(node.id);
          return note ? ({ ...node, note } as MindMapDraft['nodes'][number]) : node;
        }),
      };
      return apiSuccess(enrichedDraft, extractBasis(raw, usable), extractModelMeta(raw));
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }

  if (usable) return localSuccess(localMindMap(transcript), 'transcript');
  if (video) return localSuccess(localMetadataMindMap(video), 'metadata_only');
  return unavailable();
}

export async function aiQuiz(
  transcript: Transcript | null | undefined,
  videoId?: string,
  video?: AiVideoContext,
): Promise<AiOutcome<QuizDraft>> {
  const usable = transcriptIsUsable(transcript);
  const resolvedId = transcript?.videoId ?? videoId ?? video?.id;
  if (!usable && !video && (!resolvedId || !getIsApiConfigured())) return unavailable();

  if (resolvedId && getIsApiConfigured()) {
    try {
      const videoMeta = buildVideoMeta(video);
      const raw = await callApi<{ sourceBasis?: string; grounding?: string; provider?: string; model?: string }>(
        '/v1/ai/quiz',
        {
          videoId: resolvedId,
          ...(usable ? { transcript } : {}),
          ...(videoMeta ? { videoMeta } : {}),
        },
        false,
      );
      const parsed = parseQuizDraft(raw);
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Quiz inválido.', true) };
      return apiSuccess(parsed.value, extractBasis(raw, usable), extractModelMeta(raw));
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }

  if (usable) return localSuccess(localQuiz(transcript), 'transcript');
  if (video) return localSuccess(localMetadataQuiz(video), 'metadata_only');
  return unavailable();
}

export async function aiApplyToday(
  transcript: Transcript | null | undefined,
  videoId?: string,
  video?: AiVideoContext,
): Promise<AiOutcome<ApplyTodayPlan>> {
  const usable = transcriptIsUsable(transcript);
  const resolvedId = transcript?.videoId ?? videoId ?? video?.id;
  if (!usable && !video && (!resolvedId || !getIsApiConfigured())) return unavailable();

  if (resolvedId && getIsApiConfigured()) {
    try {
      const videoMeta = buildVideoMeta(video);
      const raw = await callApi<{ sourceBasis?: string; grounding?: string; provider?: string; model?: string }>(
        '/v1/ai/apply-today',
        {
          videoId: resolvedId,
          ...(usable ? { transcript } : {}),
          ...(videoMeta ? { videoMeta } : {}),
        },
        false,
      );
      const parsed = parseApplyTodayPlan(raw, resolvedId);
      if (!parsed.ok) {
        return { ok: false, error: aiFailure('invalid_model_output', 'Plano de aplicação inválido.', true) };
      }
      return apiSuccess(parsed.value, extractBasis(raw, usable), extractModelMeta(raw));
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }

  if (usable) return localSuccess(localApplyToday(transcript), 'transcript');
  if (video) return localSuccess(localMetadataApplyToday(video), 'metadata_only');
  return unavailable();
}

export async function aiChat(
  transcript: Transcript | null | undefined,
  question: string,
  history: { role: 'user' | 'assistant'; content: string }[] = [],
  videoId?: string,
  video?: AiVideoContext,
): Promise<AiOutcome<ChatAnswer>> {
  if (!question.trim()) {
    return { ok: false, error: aiFailure('invalid_model_output', 'Escreva uma pergunta.') };
  }
  const usable = transcriptIsUsable(transcript);
  const resolvedId = transcript?.videoId ?? videoId ?? video?.id;

  // Backend /v1/ai/chat requires a full transcript; without one, analyze metadata honestly locally.
  if (usable && resolvedId && (await canUseApi())) {
    try {
      const videoMeta = buildVideoMeta(video);
      const raw = await callApi<{ answer?: unknown; sourceBasis?: string }>('/v1/ai/chat', {
        videoId: resolvedId,
        question,
        history,
        transcript,
        ...(videoMeta ? { videoMeta } : {}),
      });
      const parsed = parseChatAnswer(raw.answer);
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Resposta inválida.', true) };
      return apiSuccess(parsed.value, extractBasis(raw, true));
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }

  if (usable) return localSuccess(localChat(transcript, question), 'transcript');
  if (video) return localSuccess(localMetadataChat(video, question), 'metadata_only');
  return unavailable();
}

export async function aiExplain(
  transcript: Transcript | null | undefined,
  concept: string,
  style: 'simple' | 'examples' | 'analogy' | 'how_it_works' | 'compare' | 'step_by_step' = 'simple',
  videoId?: string,
  video?: AiVideoContext,
): Promise<AiOutcome<ChatAnswer>> {
  const usable = transcriptIsUsable(transcript);
  const resolvedId = transcript?.videoId ?? videoId ?? video?.id;
  if (!usable && !video && (!resolvedId || !getIsApiConfigured())) return unavailable();

  if (resolvedId && getIsApiConfigured()) {
    try {
      const videoMeta = buildVideoMeta(video);
      const raw = await callApi<{ answer?: string; sourceBasis?: string; provider?: string; model?: string }>(
        '/v1/ai/explain',
        {
          videoId: resolvedId,
          concept,
          style,
          ...(usable ? { transcript } : {}),
          ...(videoMeta ? { videoMeta } : {}),
        },
        false,
      );
      const parsed = parseChatAnswer({ answer: raw.answer ?? '', references: [] });
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Explicação inválida.', true) };
      return apiSuccess(parsed.value, extractBasis(raw, usable), extractModelMeta(raw));
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }

  if (usable) return localSuccess(localExplain(transcript, concept), 'transcript');
  if (video) return localSuccess(localMetadataExplain(video, concept, style), 'metadata_only');
  return unavailable();
}

export async function aiCompare(
  transcripts: Transcript[],
  question?: string,
): Promise<AiOutcome<CompareResult>> {
  const usable = transcripts.filter((transcript) => transcriptIsUsable(transcript));
  if (usable.length < 2) {
    return {
      ok: false,
      error: aiFailure('transcript_unavailable', 'São necessárias pelo menos duas transcrições para comparar.', false),
    };
  }
  if (await canUseApi()) {
    try {
      const raw = await callApi<unknown>('/v1/ai/compare', {
        videoIds: usable.map((transcript) => transcript.videoId),
        transcripts: usable,
        ...(question ? { question } : {}),
      });
      const parsed = parseCompareResult(raw);
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Comparação inválida.', true) };
      return apiSuccess(parsed.value, 'transcript');
    } catch (error) {
      if (!shouldFallbackToLocal(error)) return { ok: false, error: apiFailure(error) };
    }
  }
  return localSuccess(localCompare(usable), 'transcript');
}

/** Cross-check a chat result against a transcript, for callers that need it. */
export function resultIsGrounded(result: AiResult<ChatAnswer>): boolean {
  if (!result.ok) return false;
  return result.value.references.length > 0 || result.value.answer.length > 0;
}
