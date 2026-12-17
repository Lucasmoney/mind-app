import type { MissionEvent, RewardActivity, RewardEvidence } from '@mind/core';
import type { PrismaClient } from '@prisma/client';
import { notFound, unprocessable } from '../../lib/errors.js';
import { isWatchActivity } from '../../lib/activities.js';

/**
 * Turns a claimed action ("I finished this video", "I wrote this note") into
 * verified context by looking the object up in the database, scoped to the
 * authenticated user. Nothing here trusts a number sent by the client.
 */

export type ActionDb = Pick<
  PrismaClient,
  'watchProgress' | 'note' | 'mindMap' | 'quizAttempt' | 'learningEvidence'
>;

export interface ActionContext {
  activity: RewardActivity;
  contentId: string;
  categoryId?: string;
  videoKind?: string;
  evidence?: RewardEvidence;
}

export async function verifyAction(
  db: ActionDb,
  userId: string,
  activity: RewardActivity,
  contentId: string,
): Promise<ActionContext> {
  if (isWatchActivity(activity)) {
    const progress = await db.watchProgress.findUnique({
      where: { userId_videoId: { userId, videoId: contentId } },
      include: { video: true },
    });
    if (!progress) {
      throw unprocessable('watch_required', 'Nenhum progresso registrado para este vídeo. Assista primeiro.', {
        videoId: contentId,
      });
    }
    const completionRatio =
      progress.durationSeconds > 0 ? Math.min(1, progress.positionSeconds / progress.durationSeconds) : 0;
    return {
      activity,
      contentId,
      ...(progress.video.categoryIds[0] ? { categoryId: progress.video.categoryIds[0] } : {}),
      videoKind: progress.video.kind,
      evidence: {
        completionRatio,
        foregroundSeconds: progress.foregroundSeconds,
        backgroundOnly: progress.foregroundSeconds === 0 && progress.backgroundSeconds > 0,
      },
    };
  }

  switch (activity) {
    case 'note': {
      const note = await db.note.findFirst({ where: { id: contentId, userId }, include: { video: true } });
      if (!note) throw notFound('Anotação');
      return {
        activity,
        contentId,
        ...(note.video?.categoryIds[0] ? { categoryId: note.video.categoryIds[0] } : {}),
      };
    }
    case 'mindmap': {
      const map = await db.mindMap.findFirst({ where: { id: contentId, userId }, include: { video: true } });
      if (!map) throw notFound('Mapa mental');
      return {
        activity,
        contentId,
        ...(map.video?.categoryIds[0] ? { categoryId: map.video.categoryIds[0] } : {}),
      };
    }
    case 'quiz': {
      const attempt = await db.quizAttempt.findFirst({
        where: { id: contentId, userId },
        include: { quiz: { include: { video: true } } },
      });
      if (!attempt) throw notFound('Tentativa de quiz');
      return {
        activity,
        contentId,
        ...(attempt.quiz.video?.categoryIds[0] ? { categoryId: attempt.quiz.video.categoryIds[0] } : {}),
      };
    }
    case 'apply':
    case 'project': {
      const evidence = await db.learningEvidence.findFirst({ where: { id: contentId, userId } });
      if (!evidence) throw notFound('Evidência de aprendizado');
      const expected = activity === 'apply' ? 'application' : 'project';
      if (evidence.kind !== expected) {
        throw unprocessable(
          'evidence_mismatch',
          `A evidência informada é do tipo "${evidence.kind}", não "${expected}".`,
        );
      }
      return { activity, contentId, categoryId: evidence.categoryId };
    }
    case 'watch_educational':
    case 'watch_documentary':
    case 'watch_philosophy':
    case 'watch_entertainment':
      // Handled by the watch branch above.
      throw new Error('unreachable');
  }
}

/** The mission events a verified action is allowed to advance. */
export function missionEventsForAction(context: ActionContext, now: Date = new Date()): MissionEvent[] {
  const occurredAt = now.toISOString();
  const events: MissionEvent[] = [];
  const withCategory = context.categoryId ? { categoryId: context.categoryId } : {};

  switch (context.activity) {
    case 'watch_educational':
      events.push({ metric: 'watch_educational', amount: 1, occurredAt, ...withCategory });
      break;
    case 'watch_documentary':
      events.push({ metric: 'watch_documentary', amount: 1, occurredAt, ...withCategory });
      break;
    case 'watch_philosophy':
      // There is no separate philosophy metric: it is a knowledge watch.
      events.push({ metric: 'watch_educational', amount: 1, occurredAt, ...withCategory });
      break;
    case 'watch_entertainment':
      // Entertainment does not advance learning missions on purpose.
      break;
    case 'note':
      events.push({ metric: 'note', amount: 1, occurredAt, ...withCategory });
      break;
    case 'mindmap':
      events.push({ metric: 'mindmap', amount: 1, occurredAt, ...withCategory });
      break;
    case 'quiz':
      events.push({ metric: 'quiz', amount: 1, occurredAt, ...withCategory });
      break;
    case 'apply':
      events.push({ metric: 'apply', amount: 1, occurredAt, ...withCategory });
      break;
    case 'project':
      events.push({ metric: 'project', amount: 1, occurredAt, ...withCategory });
      break;
  }

  // Watching something in a new category also counts as exploring it.
  if (context.categoryId && context.activity.startsWith('watch_')) {
    events.push({ metric: 'explore_category', amount: 1, categoryId: context.categoryId, occurredAt });
  }
  return events;
}
