import { randomUUID } from 'node:crypto';
import {
  parseApplyTodayPlan,
  parseChatAnswer,
  parseCompareResult,
  parseMindMapDraft,
  parseQuizDraft,
  parseSummaryContent,
  transcriptIsUsable,
  type AiTask,
  type ChatAnswer,
  type CompareResult,
  type MindMapDraft,
  type QuizDraft,
  type QuizQuestion,
  type SummaryContent,
  type Transcript,
  type Validation,
} from '@mind/core';
import { DEFAULT_MODELS, type AiSettings } from '../../config.js';
import { AppError, serviceUnavailable, unprocessable, upstreamError } from '../../lib/errors.js';
import { requireOwned } from '../../lib/ownership.js';
import { startOfUtcDay } from '../../lib/time.js';
import { resolveOrUpsertVideo } from '../../lib/youtube-video-meta.js';
import { AI_SETUP_HINT, resolveProviderSettings } from '../../providers/ai/index.js';
import { AiProviderError, type AiProvider } from '../../providers/ai/types.js';
import { toCoreMindMap } from '../library/library.service.js';
import { toCoreQuiz } from '../quiz/quiz.service.js';
import { toCoreTranscript } from '../transcripts/transcripts.service.js';
import {
  SYSTEM_ANALYST,
  SYSTEM_TUTOR,
  applyTodayMetadataPrompt,
  applyTodayPrompt,
  chatPrompt,
  comparePrompt,
  explainMetadataPrompt,
  explainPrompt,
  mindMapMetadataPrompt,
  mindMapPrompt,
  quizMetadataPrompt,
  quizPrompt,
  summaryMetadataPrompt,
  summaryPrompt,
  type VideoContext,
} from './ai.prompts.js';
import type { AiRepository } from './ai.repository.js';
import type {
  ApplyTodayBody,
  ChatBody,
  CompareBody,
  ExplainBody,
  InlineTranscript,
  MindMapBody,
  QuizBody,
  SummaryBody,
  VideoMeta,
} from './ai.schemas.js';

export type AiSourceBasis = 'transcript' | 'metadata_only';

export interface AiSourceDisclosure {
  sourceBasis: AiSourceBasis;
  limitedAnalysis: boolean;
  sourceDisclosure: string;
}

export function buildSourceDisclosure(basis: AiSourceBasis): AiSourceDisclosure {
  if (basis === 'transcript') {
    return {
      sourceBasis: 'transcript',
      limitedAnalysis: false,
      sourceDisclosure: 'Análise fundamentada na transcrição fornecida do vídeo.',
    };
  }
  return {
    sourceBasis: 'metadata_only',
    limitedAnalysis: true,
    sourceDisclosure:
      'Análise limitada aos metadados reais do vídeo (título, canal, descrição e duração), pois não há transcrição disponível. O vídeo completo não foi analisado.',
  };
}

/** Model output is untrusted text: pull the first JSON object out of it. */
export function extractJson(text: string): unknown | null {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
  } catch {
    return null;
  }
}

export interface AiServiceDeps {
  provider: AiProvider | null;
  repository: AiRepository;
  aiConfig?: AiSettings;
  now?: () => Date;
  fetchImpl?: typeof fetch;
}

type ConversationView = NonNullable<Awaited<ReturnType<AiRepository['findConversation']>>>;

export function createAiService(deps: AiServiceDeps) {
  const now = deps.now ?? (() => new Date());

  function ensureProvider(): AiProvider {
    if (!deps.provider) {
      throw serviceUnavailable('provider_not_configured', 'Nenhum provedor de IA está configurado no servidor.', {
        setupHint: AI_SETUP_HINT,
      });
    }
    return deps.provider;
  }

  function ensureVideo(videoId: string, videoMeta?: VideoMeta) {
    return resolveOrUpsertVideo({
      videoId,
      ...(videoMeta ? { videoMeta } : {}),
      findVideo: (id) => deps.repository.findVideo(id),
      ...(typeof deps.repository.upsertVideoForAi === 'function'
        ? { upsertVideoForAi: (id, meta) => deps.repository.upsertVideoForAi(id, meta) }
        : {}),
      ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    });
  }

  function toVideoContext(video: {
    title: string;
    channelName: string;
    description: string;
    durationSeconds: number;
  }): VideoContext {
    return {
      title: video.title,
      channelName: video.channelName,
      description: video.description,
      durationSeconds: video.durationSeconds,
    };
  }

  async function resolveTranscript(
    userId: string,
    videoId: string,
    inline?: InlineTranscript,
  ): Promise<Transcript | null> {
    if (inline) {
      const transcript: Transcript = {
        videoId,
        source: 'user_provided',
        ...(inline.language ? { language: inline.language } : {}),
        segments: inline.segments,
      };
      if (!transcriptIsUsable(transcript)) {
        throw unprocessable('transcript_unavailable', 'A transcrição enviada está vazia.');
      }
      return transcript;
    }
    if (!userId) return null;
    const stored = await deps.repository.findTranscript(userId, videoId);
    if (stored) {
      const transcript = toCoreTranscript(stored);
      if (transcriptIsUsable(transcript)) return transcript;
    }
    return null;
  }

  /** Tasks that must quote the video refuse to run without a transcript. */
  function requireTranscript(transcript: Transcript | null): Transcript {
    if (!transcript) {
      throw unprocessable(
        'transcript_unavailable',
        'Transcrição indisponível para este vídeo. Envie um SRT/VTT em POST /v1/transcripts ou inclua a transcrição na requisição.',
        {
          setupHint:
            'O download oficial de legendas do YouTube exige OAuth do dono do vídeo; o MIND não baixa legendas de terceiros.',
        },
      );
    }
    return transcript;
  }

  async function complete(
    userId: string,
    task: AiTask,
    request: { system: string; prompt: string; json?: boolean; maxOutputTokens?: number },
  ) {
    const provider = ensureProvider();
    try {
      const completion = await provider.complete(request);
      if (userId) {
        await deps.repository.saveUsage({
          userId,
          task,
          provider: completion.provider,
          model: completion.model,
          inputTokens: completion.inputTokens,
          outputTokens: completion.outputTokens,
          status: 'ok',
        });
      }
      return completion;
    } catch (error) {
      if (error instanceof AiProviderError) {
        if (userId) {
          await deps.repository.saveUsage({
            userId,
            task,
            provider: provider.id,
            model: provider.model,
            status: error.statusCode === 429 ? 'rate_limited' : 'error',
            errorCode: String(error.statusCode),
          });
        }
        if (error.statusCode === 429) {
          throw new AppError(
            429,
            'rate_limited',
            'O provedor de IA limitou a taxa de requisições. Tente novamente em instantes.',
          );
        }
        throw upstreamError('O provedor de IA não respondeu como esperado. Tente novamente.', {
          retryable: error.retryable,
        });
      }
      throw error;
    }
  }

  function parseModelJson<T>(text: string, parser: (value: unknown) => Validation<T>): T {
    const raw = extractJson(text);
    if (raw === null) {
      throw new AppError(502, 'invalid_model_output', 'O modelo não retornou um JSON válido.');
    }
    const result = parser(raw);
    if (!result.ok) {
      throw new AppError(502, 'invalid_model_output', `Saída do modelo inválida: ${result.error}`);
    }
    return result.value;
  }

  async function summary(userId: string, input: SummaryBody) {
    const video = await ensureVideo(input.videoId, input.videoMeta);
    const transcript = await resolveTranscript(userId, video.id, input.transcript);
    const completion = await complete(userId, 'summary', {
      system: SYSTEM_ANALYST,
      prompt: transcript
        ? summaryPrompt(input.mode, transcript)
        : summaryMetadataPrompt(input.mode, toVideoContext(video)),
      json: true,
      maxOutputTokens: 3200,
    });
    let content = parseModelJson<SummaryContent>(completion.text, parseSummaryContent);
    if (!transcript) {
      // Deterministic honesty: no timestamps can be grounded, and the overview
      // states the limitation even if the model forgot.
      content = {
        ...content,
        timestamps: [],
        overview: content.overview.startsWith('Análise limitada')
          ? content.overview
          : `Análise limitada ao título e à descrição. ${content.overview}`,
      };
    }
    const saved =
      userId && input.save
        ? await deps.repository.saveSummary({
            userId,
            videoId: video.id,
            mode: input.mode,
            content,
            provider: completion.provider,
            model: completion.model,
            basedOnTranscript: Boolean(transcript),
            transcriptSource: transcript?.source ?? 'unavailable',
          })
        : null;
    const basis: AiSourceBasis = transcript ? 'transcript' : 'metadata_only';
    return {
      id: saved?.id ?? null,
      videoId: video.id,
      mode: input.mode,
      content,
      provider: completion.provider,
      model: completion.model,
      basedOnTranscript: Boolean(transcript),
      transcriptSource: transcript?.source ?? 'unavailable',
      grounding: basis,
      ...buildSourceDisclosure(basis),
      createdAt: (saved?.createdAt ?? now()).toISOString(),
    };
  }

  async function explain(userId: string, input: ExplainBody) {
    const video = await ensureVideo(input.videoId, input.videoMeta);
    const transcript = await resolveTranscript(userId, video.id, input.transcript);
    const basis: AiSourceBasis = transcript ? 'transcript' : 'metadata_only';
    const completion = await complete(userId, 'explain', {
      system: SYSTEM_TUTOR,
      prompt: transcript
        ? explainPrompt(input.concept, input.style, transcript)
        : explainMetadataPrompt(input.concept, input.style, toVideoContext(video)),
      maxOutputTokens: 2200,
    });
    return {
      videoId: video.id,
      concept: input.concept,
      style: input.style,
      answer: completion.text.trim(),
      provider: completion.provider,
      model: completion.model,
      ...buildSourceDisclosure(basis),
    };
  }

  async function chat(userId: string, input: ChatBody) {
    const video = await ensureVideo(input.videoId, input.videoMeta);
    const transcript = requireTranscript(await resolveTranscript(userId, video.id, input.transcript));

    let conversation: ConversationView | null = input.conversationId
      ? requireOwned(await deps.repository.findConversation(userId, input.conversationId), userId, 'Conversa')
      : null;
    if (!conversation) {
      const created = await deps.repository.createConversation(userId, {
        videoId: video.id,
        title: input.question.slice(0, 80),
      });
      conversation = { ...created, messages: [] };
    }

    const history = conversation.messages
      .filter((message) => message.role !== 'system')
      .slice(-10)
      .map((message) => ({ role: message.role as 'user' | 'assistant', content: message.content }));

    const completion = await complete(userId, 'chat', {
      system: SYSTEM_TUTOR,
      prompt: chatPrompt(input.question, history, transcript),
      json: true,
      maxOutputTokens: 1200,
    });
    const answer = parseModelJson<ChatAnswer>(completion.text, parseChatAnswer);

    await deps.repository.appendMessage(conversation.id, { role: 'user', content: input.question });
    await deps.repository.appendMessage(conversation.id, {
      role: 'assistant',
      content: answer.answer,
      references: answer.references,
    });

    return { conversationId: conversation.id, answer, ...buildSourceDisclosure('transcript') };
  }

  async function getConversation(userId: string, id: string) {
    const conversation = requireOwned(await deps.repository.findConversation(userId, id), userId, 'Conversa');
    return {
      id: conversation.id,
      videoId: conversation.videoId,
      title: conversation.title,
      createdAt: conversation.createdAt.toISOString(),
      messages: conversation.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        references: message.references ?? null,
        createdAt: message.createdAt.toISOString(),
      })),
    };
  }

  async function mindMap(userId: string, input: MindMapBody) {
    const video = await ensureVideo(input.videoId, input.videoMeta);
    const transcript = await resolveTranscript(userId, video.id, input.transcript);
    const basis: AiSourceBasis = transcript ? 'transcript' : 'metadata_only';
    const completion = await complete(userId, 'mindmap', {
      system: SYSTEM_ANALYST,
      prompt: transcript ? mindMapPrompt(transcript) : mindMapMetadataPrompt(toVideoContext(video)),
      json: true,
      maxOutputTokens: 3000,
    });
    const draft = parseModelJson<MindMapDraft>(completion.text, parseMindMapDraft);

    // The model's ids are only unique inside one draft: remap them so two maps
    // can never collide on a primary key like "root".
    const idMap = new Map(draft.nodes.map((node) => [node.id, randomUUID()]));
    const nodes = draft.nodes.map((node) => ({
      id: idMap.get(node.id)!,
      label: node.label,
      ...(node.note ? { note: node.note } : {}),
      ...(node.parentId && idMap.has(node.parentId) ? { parentId: idMap.get(node.parentId)! } : {}),
    }));
    const edges = draft.edges.map((edge) => ({
      id: randomUUID(),
      from: idMap.get(edge.from) ?? edge.from,
      to: idMap.get(edge.to) ?? edge.to,
      ...(edge.label ? { label: edge.label } : {}),
    }));

    if (userId) {
      const row = await deps.repository.createMindMap(userId, {
        title: draft.title,
        videoId: video.id,
        edges,
        nodes,
      });
      return {
        ...toCoreMindMap(row),
        provider: completion.provider,
        model: completion.model,
        ...buildSourceDisclosure(basis),
      };
    }

    const timestamp = now().toISOString();
    return {
      id: randomUUID(),
      videoId: video.id,
      title: draft.title,
      nodes,
      edges,
      createdAt: timestamp,
      updatedAt: timestamp,
      source: 'ai' as const,
      provider: completion.provider,
      model: completion.model,
      ...buildSourceDisclosure(basis),
    };
  }

  async function quiz(userId: string, input: QuizBody) {
    const video = await ensureVideo(input.videoId, input.videoMeta);
    const transcript = await resolveTranscript(userId, video.id, input.transcript);
    const basis: AiSourceBasis = transcript ? 'transcript' : 'metadata_only';
    const completion = await complete(userId, 'quiz', {
      system: SYSTEM_ANALYST,
      prompt: transcript ? quizPrompt(transcript) : quizMetadataPrompt(toVideoContext(video)),
      json: true,
      maxOutputTokens: 2800,
    });
    const draft = parseModelJson<QuizDraft>(completion.text, parseQuizDraft);
    const questions: QuizQuestion[] = transcript
      ? draft.questions
      : draft.questions.map(({ timestampSeconds: _ignored, ...rest }) => rest);
    if (userId) {
      const row = await deps.repository.createQuiz(userId, {
        title: draft.title,
        videoId: video.id,
        questions,
      });
      return {
        ...toCoreQuiz(row),
        provider: completion.provider,
        model: completion.model,
        ...buildSourceDisclosure(basis),
      };
    }

    return {
      id: randomUUID(),
      videoId: video.id,
      title: draft.title,
      questions,
      createdAt: now().toISOString(),
      source: 'ai' as const,
      provider: completion.provider,
      model: completion.model,
      ...buildSourceDisclosure(basis),
    };
  }

  async function applyToday(userId: string, input: ApplyTodayBody) {
    const video = await ensureVideo(input.videoId, input.videoMeta);
    const transcript = await resolveTranscript(userId, video.id, input.transcript);
    const basis: AiSourceBasis = transcript ? 'transcript' : 'metadata_only';
    const completion = await complete(userId, 'apply_today', {
      system: SYSTEM_ANALYST,
      prompt: transcript ? applyTodayPrompt(transcript) : applyTodayMetadataPrompt(toVideoContext(video)),
      json: true,
      maxOutputTokens: 2500,
    });
    const plan = parseModelJson(completion.text, (value) => parseApplyTodayPlan(value, video.id));
    return {
      ...plan,
      provider: completion.provider,
      model: completion.model,
      ...buildSourceDisclosure(basis),
    };
  }

  async function compare(userId: string, input: CompareBody) {
    const transcripts: Transcript[] = [];
    for (const videoId of input.videoIds) {
      const video = await ensureVideo(videoId);
      const provided = input.transcripts?.find((item) => item.videoId === videoId);
      transcripts.push(requireTranscript(await resolveTranscript(userId, video.id, provided)));
    }
    const completion = await complete(userId, 'compare', {
      system: SYSTEM_ANALYST,
      prompt: comparePrompt(transcripts, input.question),
      json: true,
      maxOutputTokens: 2500,
    });
    return {
      ...parseModelJson<CompareResult>(completion.text, parseCompareResult),
      ...buildSourceDisclosure('transcript'),
    };
  }

  async function usage(userId: string) {
    const since = startOfUtcDay(now());
    const [today, recent] = await Promise.all([
      deps.repository.usageToday(userId, since),
      deps.repository.listUsage(userId, 20),
    ]);
    return {
      today: {
        requests: today._count._all,
        inputTokens: today._sum.inputTokens ?? 0,
        outputTokens: today._sum.outputTokens ?? 0,
      },
      recent: recent.map((row) => ({
        id: row.id,
        task: row.task,
        provider: row.provider,
        model: row.model,
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async function providersStatus(userId: string) {
    const aiConfig = deps.aiConfig ?? {};
    const active = resolveProviderSettings(aiConfig);
    const since = startOfUtcDay(now());
    const [today, byProvider] = await Promise.all([
      deps.repository.usageToday(userId, since),
      typeof deps.repository.usageByProvider === 'function'
        ? deps.repository.usageByProvider(userId)
        : Promise.resolve([]),
    ]);

    return {
      configured: Boolean(active),
      forcedProvider: aiConfig.forcedProvider ?? null,
      activeProvider: active ? { id: active.provider, model: active.model } : null,
      providers: [
        {
          id: 'openai' as const,
          configured: Boolean(aiConfig.openai),
          model: aiConfig.openai?.model ?? DEFAULT_MODELS.openai,
          ...(aiConfig.openai?.baseUrl ? { baseUrl: aiConfig.openai.baseUrl } : {}),
        },
        {
          id: 'anthropic' as const,
          configured: Boolean(aiConfig.anthropic),
          model: aiConfig.anthropic?.model ?? DEFAULT_MODELS.anthropic,
        },
        {
          id: 'gemini' as const,
          configured: Boolean(aiConfig.gemini),
          model: aiConfig.gemini?.model ?? DEFAULT_MODELS.gemini,
        },
      ],
      setupRequired: active
        ? null
        : {
            integration: 'ai',
            envVars: ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY'],
            hint: AI_SETUP_HINT,
          },
      usage: {
        today: {
          requests: today._count._all,
          inputTokens: today._sum.inputTokens ?? 0,
          outputTokens: today._sum.outputTokens ?? 0,
        },
        byProvider: byProvider.map((row) => ({
          provider: row.provider,
          model: row.model,
          requests: row._count._all,
          inputTokens: row._sum.inputTokens ?? 0,
          outputTokens: row._sum.outputTokens ?? 0,
        })),
      },
    };
  }

  return { summary, explain, chat, getConversation, mindMap, quiz, applyToday, compare, usage, providersStatus };
}

export type AiService = ReturnType<typeof createAiService>;
