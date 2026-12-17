import type { Transcript, TranscriptSegment } from '@mind/core';
import { notFound } from '../../lib/errors.js';
import { parseSubtitleFile } from '../../lib/transcripts.js';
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

export function createTranscriptService(repository: TranscriptRepository) {
  return {
    async upload(userId: string, input: { videoId: string; content: string; language?: string }) {
      if (!(await repository.findVideo(input.videoId))) throw notFound('Vídeo');
      const parsed = parseSubtitleFile(input.content);
      const row = await repository.upsert(userId, input.videoId, {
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
      const row = await repository.find(userId, videoId);
      if (!row) throw notFound('Transcrição');
      return toCoreTranscript(row);
    },

    async remove(userId: string, videoId: string) {
      const result = await repository.remove(userId, videoId);
      if (result.count === 0) throw notFound('Transcrição');
      return { deleted: true };
    },
  };
}

export type TranscriptService = ReturnType<typeof createTranscriptService>;
