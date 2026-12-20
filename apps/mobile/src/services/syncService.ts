import type {
  LedgerEntry,
  MindMap,
  Mission,
  MusicReference,
  Note,
  SavedVideo,
  Summary,
  Video,
  WatchProgress,
} from '@mind/core';
import { apiRequest } from '@/services/apiClient';
import { canSyncWithBackend, pushMindMapCreate, pushMusicReference, pushNoteCreate } from '@/services/syncBridge';
import { useContentStore } from '@/state/content';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useMusicStore } from '@/state/music';

export interface SyncResult {
  ok: boolean;
  offline?: boolean;
}

interface SavedRow {
  videoId: string;
  list: 'favorites' | 'watch_later' | 'history';
  savedAt: string;
  video?: Video;
}

interface HistoryRow extends WatchProgress {
  video?: Video;
}

export async function syncLibrary(): Promise<SyncResult> {
  if (!(await canSyncWithBackend())) return { ok: false, offline: true };

  const [favRes, laterRes, historyRes, notesRes, summariesRes, mapsRes] = await Promise.allSettled([
    apiRequest<{ items: SavedRow[] }>('/v1/library/saved?list=favorites&limit=100'),
    apiRequest<{ items: SavedRow[] }>('/v1/library/saved?list=watch_later&limit=100'),
    apiRequest<{ items: HistoryRow[] }>('/v1/history?limit=100'),
    apiRequest<{ items: Note[] }>('/v1/library/notes?limit=100'),
    apiRequest<{ items: Summary[] }>('/v1/library/summaries?limit=100'),
    apiRequest<{ items: MindMap[] }>('/v1/library/mindmaps?limit=100'),
  ]);

  const videosToCache: Video[] = [];
  const savedVideos: SavedVideo[] = [];

  for (const res of [favRes, laterRes]) {
    if (res.status === 'fulfilled') {
      for (const row of res.value.items ?? []) {
        savedVideos.push({ videoId: row.videoId, list: row.list, savedAt: row.savedAt });
        if (row.video) videosToCache.push(row.video);
      }
    }
  }

  const progress: Record<string, WatchProgress> = {};
  if (historyRes.status === 'fulfilled') {
    for (const row of historyRes.value.items ?? []) {
      const { video, ...wp } = row;
      progress[wp.videoId] = wp;
      if (video) videosToCache.push(video);
    }
  }

  if (videosToCache.length > 0) {
    useContentStore.getState().cacheVideos(videosToCache);
  }

  const notes = notesRes.status === 'fulfilled' ? notesRes.value.items : undefined;
  const summaries = summariesRes.status === 'fulfilled' ? summariesRes.value.items : undefined;
  const mindmaps = mapsRes.status === 'fulfilled' ? mapsRes.value.items : undefined;

  useLibraryStore.getState().mergeRemoteLibrary({
    ...(savedVideos.length > 0 ? { savedVideos } : {}),
    ...(Object.keys(progress).length > 0 ? { progress } : {}),
    ...(notes ? { notes } : {}),
    ...(summaries ? { summaries } : {}),
    ...(mindmaps ? { mindmaps } : {}),
  });

  // Push local-only notes and mindmaps created offline.
  const state = useLibraryStore.getState();
  for (const note of state.notes) {
    if (note.id.startsWith('note-')) {
      void pushNoteCreate(note, (remote) => useLibraryStore.getState().replaceNoteId(note.id, remote));
    }
  }
  for (const map of state.mindmaps) {
    if (map.id.startsWith('map-')) {
      void pushMindMapCreate(map, (remote) => useLibraryStore.getState().replaceMindMapId(map.id, remote));
    }
  }

  const anySuccess = [favRes, laterRes, historyRes, notesRes, summariesRes, mapsRes].some(
    (r) => r.status === 'fulfilled',
  );
  return { ok: anySuccess, offline: !anySuccess };
}

export async function syncMusicReferences(): Promise<SyncResult> {
  if (!(await canSyncWithBackend())) return { ok: false, offline: true };
  try {
    const res = await apiRequest<{ items: MusicReference[] }>('/v1/music/references');
    const remoteItems = res.items ?? [];
    useMusicStore.getState().mergeRemoteReferences(remoteItems);

    const localOnly = useMusicStore
      .getState()
      .references.filter(
        (ref) =>
          ref.id.startsWith('music-ref-') &&
          !remoteItems.some((r) => r.url === ref.url && r.title === ref.title),
      );

    for (const ref of localOnly) {
      void pushMusicReference(
        { title: ref.title, ...(ref.artist ? { artist: ref.artist } : {}), url: ref.url },
        (remote) => useMusicStore.getState().replaceReference(ref.id, remote),
      );
    }

    return { ok: true };
  } catch {
    return { ok: false, offline: true };
  }
}

export async function syncEconomy(): Promise<SyncResult> {
  if (!(await canSyncWithBackend())) return { ok: false, offline: true };
  const [balanceRes, ledgerRes, missionsRes] = await Promise.allSettled([
    apiRequest<{ xp: number; coins: number }>('/v1/economy/balance'),
    apiRequest<{ items: LedgerEntry[] }>('/v1/economy/ledger?limit=50'),
    apiRequest<{ items: Mission[] }>('/v1/missions'),
  ]);

  if (balanceRes.status !== 'fulfilled') return { ok: false, offline: true };

  useEconomyStore.getState().reconcileRemoteEconomy({
    xp: balanceRes.value.xp,
    coins: balanceRes.value.coins,
    ...(ledgerRes.status === 'fulfilled' ? { ledger: ledgerRes.value.items } : {}),
    ...(missionsRes.status === 'fulfilled' ? { missions: missionsRes.value.items } : {}),
  });

  return { ok: true };
}

export async function syncAll(): Promise<void> {
  if (!(await canSyncWithBackend())) return;
  await Promise.allSettled([syncLibrary(), syncMusicReferences(), syncEconomy()]);
}
