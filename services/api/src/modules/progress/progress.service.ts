import { DEFAULT_ECONOMY_CONFIG, type WatchProgress as CoreWatchProgress } from '@mind/core';
import type { WatchProgress } from '@prisma/client';
import { notFound } from '../../lib/errors.js';
import { toCoreVideo } from '../videos/videos.serializers.js';
import type { ProgressRepository } from './progress.repository.js';
import type { UpsertProgressInput } from './progress.schemas.js';

export function toCoreWatchProgress(row: WatchProgress): CoreWatchProgress {
  return {
    videoId: row.videoId,
    positionSeconds: row.positionSeconds,
    durationSeconds: row.durationSeconds,
    completed: row.completed,
    foregroundSeconds: row.foregroundSeconds,
    backgroundSeconds: row.backgroundSeconds,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function completionFor(positionSeconds: number, durationSeconds: number): {
  position: number;
  completed: boolean;
} {
  const position = durationSeconds > 0 ? Math.min(positionSeconds, durationSeconds) : positionSeconds;
  const ratio = durationSeconds > 0 ? position / durationSeconds : 0;
  return {
    position,
    completed: durationSeconds > 0 && ratio >= DEFAULT_ECONOMY_CONFIG.watch.minCompletionRatio,
  };
}

export function createProgressService(repository: ProgressRepository) {
  async function upsert(userId: string, input: UpsertProgressInput) {
    const video = await repository.findVideo(input.videoId);
    if (!video) throw notFound('Vídeo');

    const duration = input.durationSeconds > 0 ? input.durationSeconds : video.durationSeconds;
    const { position, completed } = completionFor(input.positionSeconds, duration);
    const row = await repository.upsert(userId, input.videoId, {
      positionSeconds: position,
      durationSeconds: duration,
      completed,
      foregroundSeconds: input.foregroundSeconds ?? 0,
      backgroundSeconds: input.backgroundSeconds ?? 0,
    });
    return toCoreWatchProgress(row);
  }

  async function getByVideo(userId: string, videoId: string) {
    const row = await repository.findByVideo(userId, videoId);
    return row ? toCoreWatchProgress(row) : null;
  }

  async function history(userId: string, input: { limit: number; offset: number }) {
    const [rows, total] = await Promise.all([
      repository.listHistory(userId, { take: input.limit, skip: input.offset }),
      repository.countHistory(userId),
    ]);
    return {
      items: rows.map((row) => ({
        ...toCoreWatchProgress(row),
        video: toCoreVideo(row.video, row.video.channel),
      })),
      total,
      nextOffset: input.offset + rows.length < total ? input.offset + rows.length : null,
    };
  }

  return { upsert, getByVideo, history };
}

export type ProgressService = ReturnType<typeof createProgressService>;
