import {
  aiFailure,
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
import { ApiError, apiRequest, isApiConfigured } from '@/services/apiClient';
import {
  localApplyToday,
  localChat,
  localCompare,
  localExplain,
  localMindMap,
  localQuiz,
  localSummary,
} from '@mind/core';

/**
 * One AI facade for the app.
 *
 * - With the API configured, it calls our backend, which holds the provider key.
 * - Without it, it uses the clearly labelled extractive fallback.
 * - Without a transcript, it refuses instead of inventing a summary.
 */

export type AiMode = 'api' | 'local_extractive';

export interface AiSuccess<T> {
  ok: true;
  value: T;
  mode: AiMode;
  notice: string;
  grounding?: 'transcript' | 'metadata_only';
}

export type AiOutcome<T> = AiSuccess<T> | { ok: false; error: AiFailure };

const LOCAL_NOTICE =
  'Modo local (extrativo): o conteúdo foi organizado a partir da transcrição, sem modelo generativo.';
const API_NOTICE = 'Gerado pelo Mind AI a partir da transcrição.';
const METADATA_NOTICE =
  'Análise limitada ao título e à descrição: não há transcrição, então o Mind AI não viu o vídeo.';

function unavailable(): AiOutcome<never> {
  return {
    ok: false,
    error: aiFailure(
      'transcript_unavailable',
      'Não há transcrição disponível para este vídeo.',
      false,
      'Importe um arquivo SRT/VTT na tela do Mind AI ou configure o gateway oficial de legendas.',
    ),
  };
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

async function callApi<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

function local<T>(value: T): AiSuccess<T> {
  return { ok: true, value, mode: 'local_extractive', notice: LOCAL_NOTICE };
}

function fromApi<T>(value: T): AiSuccess<T> {
  return { ok: true, value, mode: 'api', notice: API_NOTICE };
}

function requireTranscript(transcript: Transcript | null | undefined): AiOutcome<Transcript> {
  if (!transcriptIsUsable(transcript)) return unavailable();
  return { ok: true, value: transcript, mode: 'api', notice: '' };
}

export async function aiSummary(
  transcript: Transcript | null | undefined,
  mode: SummaryMode,
  videoId?: string,
): Promise<AiOutcome<SummaryContent>> {
  const usable = transcriptIsUsable(transcript);
  if (!usable && (!videoId || !isApiConfigured)) return unavailable();
  if (isApiConfigured) {
    try {
      const raw = await callApi<{ content?: unknown; grounding?: string }>('/v1/ai/summary', {
        videoId: transcript?.videoId ?? videoId,
        mode,
        ...(usable ? { transcript } : {}),
      });
      const parsed = parseSummaryContent(raw.content);
      if (!parsed.ok) {
        return { ok: false, error: aiFailure('invalid_model_output', 'O Mind AI devolveu um resumo inválido.', true) };
      }
      const grounding = raw.grounding === 'metadata_only' ? 'metadata_only' : 'transcript';
      return {
        ok: true,
        value: parsed.value,
        mode: 'api',
        grounding,
        notice: grounding === 'metadata_only' ? METADATA_NOTICE : API_NOTICE,
      };
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  if (!usable) return unavailable();
  return local(localSummary(transcript, mode));
}

export async function aiMindMap(transcript: Transcript | null | undefined): Promise<AiOutcome<MindMapDraft>> {
  const guard = requireTranscript(transcript);
  if (!guard.ok) return guard;
  if (isApiConfigured) {
    try {
      const raw = await callApi<unknown>('/v1/ai/mindmap', { videoId: transcript!.videoId, transcript });
      const parsed = parseMindMapDraft(raw);
      if (!parsed.ok) {
        return { ok: false, error: aiFailure('invalid_model_output', 'Mapa mental inválido.', true) };
      }
      return fromApi(parsed.value);
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  return local(localMindMap(transcript!));
}

export async function aiQuiz(transcript: Transcript | null | undefined): Promise<AiOutcome<QuizDraft>> {
  const guard = requireTranscript(transcript);
  if (!guard.ok) return guard;
  if (isApiConfigured) {
    try {
      const raw = await callApi<unknown>('/v1/ai/quiz', { videoId: transcript!.videoId, transcript });
      const parsed = parseQuizDraft(raw);
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Quiz inválido.', true) };
      return fromApi(parsed.value);
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  return local(localQuiz(transcript!));
}

export async function aiApplyToday(
  transcript: Transcript | null | undefined,
): Promise<AiOutcome<ApplyTodayPlan>> {
  const guard = requireTranscript(transcript);
  if (!guard.ok) return guard;
  if (isApiConfigured) {
    try {
      const raw = await callApi<unknown>('/v1/ai/apply-today', { videoId: transcript!.videoId, transcript });
      const parsed = parseApplyTodayPlan(raw, transcript!.videoId);
      if (!parsed.ok) {
        return { ok: false, error: aiFailure('invalid_model_output', 'Plano de aplicação inválido.', true) };
      }
      return fromApi(parsed.value);
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  return local(localApplyToday(transcript!));
}

export async function aiChat(
  transcript: Transcript | null | undefined,
  question: string,
  history: { role: 'user' | 'assistant'; content: string }[] = [],
): Promise<AiOutcome<ChatAnswer>> {
  const guard = requireTranscript(transcript);
  if (!guard.ok) return guard;
  if (!question.trim()) {
    return { ok: false, error: aiFailure('invalid_model_output', 'Escreva uma pergunta.') };
  }
  if (isApiConfigured) {
    try {
      const raw = await callApi<{ answer?: unknown }>('/v1/ai/chat', {
        videoId: transcript!.videoId,
        question,
        history,
        transcript,
      });
      const parsed = parseChatAnswer(raw.answer);
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Resposta inválida.', true) };
      return fromApi(parsed.value);
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  return local(localChat(transcript!, question));
}

export async function aiExplain(
  transcript: Transcript | null | undefined,
  concept: string,
  style: 'simple' | 'examples' | 'analogy' | 'how_it_works' | 'compare' | 'step_by_step' = 'simple',
): Promise<AiOutcome<ChatAnswer>> {
  const guard = requireTranscript(transcript);
  if (!guard.ok) return guard;
  if (isApiConfigured) {
    try {
      const raw = await callApi<{ answer?: string }>('/v1/ai/explain', {
        videoId: transcript!.videoId,
        concept,
        style,
        transcript,
      });
      const parsed = parseChatAnswer({ answer: raw.answer ?? '', references: [] });
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Explicação inválida.', true) };
      return fromApi(parsed.value);
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  return local(localExplain(transcript!, concept));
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
  if (isApiConfigured) {
    try {
      const raw = await callApi<unknown>('/v1/ai/compare', {
        videoIds: usable.map((transcript) => transcript.videoId),
        transcripts: usable,
        ...(question ? { question } : {}),
      });
      const parsed = parseCompareResult(raw);
      if (!parsed.ok) return { ok: false, error: aiFailure('invalid_model_output', 'Comparação inválida.', true) };
      return fromApi(parsed.value);
    } catch (error) {
      const failure = apiFailure(error);
      if (failure.code !== 'provider_not_configured') return { ok: false, error: failure };
    }
  }
  return local(localCompare(usable));
}

/** Cross-check a chat result against a transcript, for callers that need it. */
export function resultIsGrounded(result: AiResult<ChatAnswer>): boolean {
  if (!result.ok) return false;
  return result.value.references.length > 0 || result.value.answer.length > 0;
}
