import {
  isWatchActivity,
  isYoutubeRestrictedActivity,
  type LearningEvidenceKind,
  type MindMap,
  type MindMapEdge,
  type MindMapNode,
  type MusicReference,
  type Note,
  type RewardActivity,
  type SavedList,
  type WatchProgress,
} from '@mind/core';
import { apiRequest, getAccessToken, isApiConfigured } from '@/services/apiClient';
import { useSessionStore } from '@/state/session';

const PROGRESS_THROTTLE_MS = 10_000;
const lastProgressPush = new Map<string, number>();

export async function canSyncWithBackend(): Promise<boolean> {
  if (!isApiConfigured) return false;
  if (useSessionStore.getState().status !== 'signed_in') return false;
  const token = await getAccessToken();
  return Boolean(token);
}

export async function pushSavedVideo(
  videoId: string,
  list: SavedList,
  action: 'save' | 'unsave',
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    if (action === 'save') {
      await apiRequest('/v1/library/saved', {
        method: 'POST',
        body: JSON.stringify({ videoId, list }),
      });
    } else {
      await apiRequest(`/v1/library/saved/${encodeURIComponent(videoId)}?list=${encodeURIComponent(list)}`, {
        method: 'DELETE',
      });
    }
  } catch {
    // Offline-first: keep local SQLite state intact.
  }
}

export async function pushProgress(entry: WatchProgress): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  const now = Date.now();
  const prev = lastProgressPush.get(entry.videoId) ?? 0;
  if (!entry.completed && now - prev < PROGRESS_THROTTLE_MS) return;
  lastProgressPush.set(entry.videoId, now);
  try {
    await apiRequest('/v1/progress', {
      method: 'PUT',
      body: JSON.stringify({
        videoId: entry.videoId,
        positionSeconds: Math.max(0, Math.round(entry.positionSeconds)),
        durationSeconds: Math.max(0, Math.round(entry.durationSeconds)),
        foregroundSeconds: Math.max(0, Math.round(entry.foregroundSeconds)),
        backgroundSeconds: Math.max(0, Math.round(entry.backgroundSeconds)),
      }),
    });
  } catch {
    // Silent fallback when offline or video metadata is local-only.
  }
}

export async function pushNoteCreate(
  note: Note,
  onSynced?: (remote: Note) => void,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    const remote = await apiRequest<Note>('/v1/library/notes', {
      method: 'POST',
      body: JSON.stringify({
        title: note.title,
        body: note.body || ' ',
        tags: note.tags,
        ...(note.videoId ? { videoId: note.videoId } : {}),
      }),
    });
    if (remote?.id && onSynced) onSynced(remote);
  } catch {
    // Keep local SQLite copy.
  }
}

export async function pushNoteUpdate(
  id: string,
  patch: Partial<Pick<Note, 'title' | 'body' | 'tags'>>,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (id.startsWith('note-')) return;
  try {
    await apiRequest(`/v1/library/notes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.body !== undefined ? { body: patch.body || ' ' } : {}),
        ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
      }),
    });
  } catch {
    // Silent fallback.
  }
}

export async function pushNoteDelete(id: string): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (id.startsWith('note-')) return;
  try {
    await apiRequest(`/v1/library/notes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Silent fallback.
  }
}

export async function pushSummaryDelete(id: string): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (id.startsWith('summary-')) return;
  try {
    await apiRequest(`/v1/library/summaries/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Silent fallback.
  }
}

export async function pushMindMapCreate(
  map: MindMap,
  onSynced?: (remote: MindMap) => void,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    const remote = await apiRequest<MindMap>('/v1/library/mindmaps', {
      method: 'POST',
      body: JSON.stringify({
        title: map.title,
        ...(map.videoId ? { videoId: map.videoId } : {}),
        nodes: map.nodes,
        edges: map.edges,
      }),
    });
    if (remote?.id && onSynced) onSynced(remote);
  } catch {
    // Silent fallback.
  }
}

export async function pushMindMapUpdate(
  id: string,
  patch: { title?: string; nodes?: MindMapNode[]; edges?: MindMapEdge[] },
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (id.startsWith('map-')) return;
  try {
    await apiRequest(`/v1/library/mindmaps/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  } catch {
    // Silent fallback.
  }
}

export async function pushMindMapDelete(id: string): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (id.startsWith('map-')) return;
  try {
    await apiRequest(`/v1/library/mindmaps/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Silent fallback.
  }
}

export async function pushTranscriptUpload(
  videoId: string,
  content: string,
  language?: string,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    await apiRequest('/v1/transcripts', {
      method: 'POST',
      body: JSON.stringify({
        videoId,
        content,
        ...(language ? { language } : {}),
      }),
    });
  } catch {
    // Silent fallback: transcript stays persisted in SQLite.
  }
}

export async function pushMusicReference(
  input: { title: string; artist?: string; url: string },
  onSynced?: (remote: MusicReference) => void,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    const remote = await apiRequest<MusicReference>('/v1/music/references', {
      method: 'POST',
      body: JSON.stringify({
        title: input.title,
        ...(input.artist ? { artist: input.artist } : {}),
        url: input.url,
      }),
    });
    if (remote?.id && onSynced) onSynced(remote);
  } catch {
    // Silent fallback: reference stays in SQLite.
  }
}

export async function deleteMusicReferenceRemote(id: string): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (id.startsWith('music-ref-')) return;
  try {
    await apiRequest(`/v1/music/references/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Silent fallback.
  }
}

export async function pushIndependentReward(
  activity: RewardActivity,
  contentId: string,
  onBalance?: (balance: { xp: number; coins: number }) => void,
): Promise<void> {
  // YouTube watch_* and engagement activities must never be sent as rewardable actions.
  if (isWatchActivity(activity) || isYoutubeRestrictedActivity(String(activity))) return;
  if (!contentId || !(await canSyncWithBackend())) return;
  try {
    const response = await apiRequest<{ balance?: { xp: number; coins: number } }>('/v1/economy/reward', {
      method: 'POST',
      body: JSON.stringify({ activity, contentId }),
    });
    if (response.balance && onBalance) onBalance(response.balance);
  } catch {
    // Silent fallback when content is local-only or offline.
  }
}

export async function pushMissionClaim(
  missionId: string,
  onBalance?: (balance: { xp: number; coins: number }) => void,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  if (missionId.startsWith('mission-custom-') || missionId.startsWith('mission-challenge-')) return;
  try {
    const response = await apiRequest<{ balance?: { xp: number; coins: number } }>(
      `/v1/missions/${encodeURIComponent(missionId)}/claim`,
      { method: 'POST' },
    );
    if (response.balance && onBalance) onBalance(response.balance);
  } catch {
    // Silent fallback.
  }
}

export async function pushShopPurchase(
  input: { itemId: string; kind: string; cost: number; name: string },
  onBalance?: (balance: { xp: number; coins: number }) => void,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    const response = await apiRequest<{ balance?: { xp: number; coins: number } }>('/v1/economy/purchase', {
      method: 'POST',
      body: JSON.stringify({
        itemId: input.itemId,
        kind: input.kind,
        cost: input.cost,
        name: input.name,
      }),
    });
    if (response?.balance && onBalance) onBalance(response.balance);
  } catch {
    // Offline-first: keep local SQLite state intact.
  }
}

export async function pushKnowledgeEvidence(
  categoryId: string,
  kind: LearningEvidenceKind,
  sourceId: string,
): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  try {
    await apiRequest('/v1/knowledge/evidence', {
      method: 'POST',
      body: JSON.stringify({ categoryId, kind, sourceId }),
    });
  } catch {
    // Offline-first: keep local SQLite state intact.
  }
}
