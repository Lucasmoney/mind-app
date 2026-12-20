import type { Transcript, TranscriptSegment } from '@mind/core';
import { notFound } from '../../lib/errors.js';
import { parseSubtitleFile } from '../../lib/transcripts.js';
import { resolveOrUpsertVideo, type VideoMeta } from '../../lib/youtube-video-meta.js';
import type { TranscriptRepository } from './transcripts.repository.js';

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
