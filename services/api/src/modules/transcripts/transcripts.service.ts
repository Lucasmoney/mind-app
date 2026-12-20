import { transcriptIsUsable, type Transcript, type TranscriptSegment } from '@mind/core';
import type { AiSettings } from '../../config.js';
import { notFound, serviceUnavailable, tooManyRequests, unprocessable, upstreamError } from '../../lib/errors.js';
import { parseSubtitleFile } from '../../lib/transcripts.js';
import {
  extractYoutubeVideoId,
  resolveOrUpsertVideo,
  type VideoMeta,
} from '../../lib/youtube-video-meta.js';
import { transcribeYoutubeWithGemini } from '../../providers/ai/gemini.js';
import { AI_SETUP_HINT } from '../../providers/ai/index.js';
import { AiProviderError } from '../../providers/ai/types.js';
import type { TranscriptRepository } from './transcripts.repository.js';
import type { TranscribeYoutubeBody } from './transcripts.schemas.js';

export function toCoreTranscript(row: {
  videoId: string;
  source: 'official' | 'user_provided' | 'unavailable';
  language: string | null;
  segments: unknown;
}): Transcript {
  return {
    videoId: row.videoId,
    source: row.source,
    ...(row.language ? { language: row.language } : {}),
    segments: (row.segments ?? []) as TranscriptSegment[],
  };
}

export interface TranscriptServiceOptions {
  fetchImpl?: typeof fetch;
  aiConfig?: AiSettings;
}

function normalizeYoutubeId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return extractYoutubeVideoId(trimmed);
}

export function createTranscriptService(repository: TranscriptRepository, options?: TranscriptServiceOptions) {
  return {
    async upload(userId: string, input: { videoId: string; content: string; language?: string; videoMeta?: VideoMeta }) {
      const video = await resolveOrUpsertVideo({
        videoId: input.videoId,
        ...(input.videoMeta ? { videoMeta: input.videoMeta } : {}),
        findVideo: (id) => repository.findVideo(id),
        ...(typeof repository.upsertVideoForAi === 'function'
          ? { upsertVideoForAi: (id, meta) => repository.upsertVideoForAi(id, meta) }
          : {}),
        ...(options?.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      });
      const parsed = parseSubtitleFile(input.content);
      const row = await repository.upsert(userId, video.id, {
        segments: parsed.segments,
        ...(input.language ? { language: input.language } : {}),
      });
      return {
        ...toCoreTranscript(row),
        format: parsed.format,
        segmentCount: parsed.segments.length,
        characters: parsed.text.length,
      };
    },

    async transcribeYoutube(userId: string | undefined, input: TranscribeYoutubeBody) {
      const gemini = options?.aiConfig?.gemini;
      if (!gemini?.apiKey) {
        throw serviceUnavailable(
          'provider_not_configured',
          'Gemini não está configurado no servidor para transcrição automática.',
          { setupHint: AI_SETUP_HINT },
        );
      }

      const existingVideo =
        (await repository.findVideo(input.videoId)) ??
        (input.youtubeId ? await repository.findVideo(input.youtubeId) : null);

      const candidateYoutubeId = normalizeYoutubeId(input.youtubeId) ?? extractYoutubeVideoId(input.videoId);
      if (!existingVideo && !candidateYoutubeId) {
        throw unprocessable(
          'not_youtube_video',
          'A transcrição automática com Gemini requer um vídeo real do YouTube.',
        );
      }

      const video =
        existingVideo ??
        (await resolveOrUpsertVideo({
          videoId: extractYoutubeVideoId(input.videoId) ? input.videoId : `yt-${candidateYoutubeId!}`,
          ...(input.videoMeta ? { videoMeta: input.videoMeta } : {}),
          findVideo: (id) => repository.findVideo(id),
          ...(typeof repository.upsertVideoForAi === 'function'
            ? { upsertVideoForAi: (id, meta) => repository.upsertVideoForAi(id, meta) }
            : {}),
          ...(options?.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
        }));

      const youtubeId =
        normalizeYoutubeId(input.youtubeId) ??
        normalizeYoutubeId(video.youtubeId) ??
        extractYoutubeVideoId(input.videoId);

      if (!youtubeId) {
        throw unprocessable(
          'not_youtube_video',
          'A transcrição automática com Gemini requer um vídeo real do YouTube.',
        );
      }

      if (!input.force) {
        const userRow = userId ? await repository.find(userId, video.id) : null;
        const userTranscript = userRow ? toCoreTranscript(userRow) : null;
        if (userRow && transcriptIsUsable(userTranscript)) {
          return {
            id: userRow.id,
            ...userTranscript,
            createdAt: userRow.createdAt.toISOString(),
            provider: 'gemini' as const,
            model: gemini.model,
            cached: true,
          };
        }

        const cachedRow =
          typeof repository.findAnyTranscriptForVideo === 'function'
            ? await repository.findAnyTranscriptForVideo(video.id)
            : null;
        const cachedTranscript = cachedRow ? toCoreTranscript(cachedRow) : null;
        if (cachedRow && transcriptIsUsable(cachedTranscript)) {
          let persistedRow = cachedRow;
          if (userId && cachedRow.userId !== userId) {
            persistedRow = await repository.upsert(userId, video.id, {
              segments: cachedTranscript.segments,
              ...(cachedTranscript.language ? { language: cachedTranscript.language } : {}),
              source: cachedTranscript.source === 'official' ? 'official' : 'user_provided',
            });
          }
          return {
            id: persistedRow.id,
            ...toCoreTranscript(persistedRow),
            createdAt: persistedRow.createdAt.toISOString(),
            provider: 'gemini' as const,
            model: gemini.model,
            cached: true,
          };
        }
      }

      let generated: Awaited<ReturnType<typeof transcribeYoutubeWithGemini>>;
      try {
        generated = await transcribeYoutubeWithGemini({
          apiKey: gemini.apiKey,
          model: gemini.model,
          youtubeId,
          ...(video.title ? { title: video.title } : {}),
          ...(options?.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
        });
      } catch (error) {
        if (error instanceof AiProviderError) {
          if (error.statusCode === 429) {
            throw tooManyRequests('O Gemini limitou a taxa de requisições. Tente novamente em instantes.');
          }
          throw upstreamError(error.message, { retryable: error.retryable });
        }
        throw error;
      }

      if (userId) {
        const saved = await repository.upsert(userId, video.id, {
          segments: generated.segments,
          language: generated.language,
          source: 'official',
        });
        return {
          id: saved.id,
          ...toCoreTranscript(saved),
          createdAt: saved.createdAt.toISOString(),
          provider: 'gemini' as const,
          model: generated.model,
          cached: false,
        };
      }

      return {
        id: video.id,
        videoId: video.id,
        language: generated.language,
        source: 'official' as const,
        segments: generated.segments,
        createdAt: new Date().toISOString(),
        provider: 'gemini' as const,
        model: generated.model,
        cached: false,
      };
    },

    async get(userId: string, videoId: string) {
      const resolvedVideoId = (await repository.findVideo(videoId))?.id ?? videoId;
      const row = await repository.find(userId, resolvedVideoId);
      if (!row) throw notFound('Transcrição');
      return toCoreTranscript(row);
    },

    async remove(userId: string, videoId: string) {
      const resolvedVideoId = (await repository.findVideo(videoId))?.id ?? videoId;
      const result = await repository.remove(userId, resolvedVideoId);
      if (result.count === 0) throw notFound('Transcrição');
      return { deleted: true };
    },
  };
}

export type TranscriptService = ReturnType<typeof createTranscriptService>;
