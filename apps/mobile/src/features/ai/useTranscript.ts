import { useCallback, useEffect, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';
import {
  parseSubtitles,
  transcriptIsUsable,
  type Transcript,
  type TranscriptSegment,
} from '@mind/core';
import { transcriptFor } from '@/data/demo/catalog';
import { ApiError, apiRequest, getAccessToken, getIsApiConfigured } from '@/services/apiClient';
import { pushTranscriptUpload } from '@/services/syncBridge';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

export interface OfficialCaptionNotice {
  kind: 'info' | 'error' | 'success';
  message: string;
}

export interface TranscriptVideoContext {
  title?: string;
  channelName?: string;
  description?: string;
  durationSeconds?: number;
  youtubeId?: string;
}

export interface UseTranscriptOptions {
  autoTranscribe?: boolean;
  video?: TranscriptVideoContext;
}

export interface TranscribeWithGeminiOptions {
  force?: boolean;
  video?: TranscriptVideoContext;
}

const GEMINI_TRANSCRIPT_KEY_PREFIX = 'mind.transcript.gemini.';
const geminiTranscribedMemory = new Set<string>();
const inFlightTranscriptions = new Map<string, Promise<Transcript | null>>();

function readGeminiFlag(videoId: string): boolean {
  if (!videoId) return false;
  if (geminiTranscribedMemory.has(videoId)) return true;
  try {
    const val = Storage.getItemSync(`${GEMINI_TRANSCRIPT_KEY_PREFIX}${videoId}`);
    if (val === '1') {
      geminiTranscribedMemory.add(videoId);
      return true;
    }
  } catch {
    // Ignore storage failures in test environments.
  }
  return false;
}

function writeGeminiFlag(videoId: string, enabled: boolean): void {
  if (!videoId) return;
  if (enabled) geminiTranscribedMemory.add(videoId);
  else geminiTranscribedMemory.delete(videoId);
  try {
    if (enabled) Storage.setItemSync(`${GEMINI_TRANSCRIPT_KEY_PREFIX}${videoId}`, '1');
    else Storage.removeItemSync(`${GEMINI_TRANSCRIPT_KEY_PREFIX}${videoId}`);
  } catch {
    // Ignore storage failures in test environments.
  }
}

export function extractYoutubeId(videoId: string, explicitYoutubeId?: string): string | null {
  const candidates = [
    explicitYoutubeId?.trim(),
    videoId.startsWith('yt-') ? videoId.slice(3).trim() : videoId.trim(),
  ];
  for (const candidate of candidates) {
    if (candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

function buildTranscribeVideoMeta(video?: TranscriptVideoContext) {
  if (!video) return undefined;
  const title = video.title?.trim().slice(0, 300);
  const channelName = video.channelName?.trim().slice(0, 200);
  const description = video.description?.trim().slice(0, 10_000);
  const durationSeconds =
    typeof video.durationSeconds === 'number' && Number.isFinite(video.durationSeconds) && video.durationSeconds > 0
      ? Math.min(86_400, Math.round(video.durationSeconds))
      : undefined;
  if (!title && !channelName && !description && durationSeconds === undefined) {
    return undefined;
  }
  return {
    ...(title ? { title } : {}),
    ...(channelName ? { channelName } : {}),
    ...(description ? { description } : {}),
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
  };
}

function parsePlainOrTimestampedTranscript(raw: string): TranscriptSegment[] {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const segments: TranscriptSegment[] = [];
  let cursor = 0;

  // Detect optional leading timestamps like "01:23 text" or "[1:02:03] text"
  const tsPattern = /^\[?(\d{1,2}:)?\d{1,2}:\d{2}\]?\s*(.+)$/;

  for (const line of lines) {
    const match = tsPattern.exec(line);
    if (match) {
      const timeStr = line.replace(/^\[?/, '').split(/[\]\s]/)[0] ?? '';
      const parts = timeStr.split(':').map(Number);
      const seconds =
        parts.length === 3
          ? (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0)
          : (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
      const text = (match[2] ?? '').trim();
      if (text) {
        const start = Number.isFinite(seconds) ? seconds : cursor;
        segments.push({ startSeconds: start, endSeconds: start + 15, text });
        cursor = start + 15;
        continue;
      }
    }

    // Split overly long paragraphs into readable chunks (~220 chars)
    if (line.length <= 240) {
      segments.push({ startSeconds: cursor, endSeconds: cursor + 12, text: line });
      cursor += 12;
    } else {
      const sentences = line.split(/(?<=[.!?])\s+/).filter(Boolean);
      for (const sentence of sentences) {
        segments.push({ startSeconds: cursor, endSeconds: cursor + 10, text: sentence.trim() });
        cursor += 10;
      }
    }
  }

  return segments.slice(0, 4500);
}

function formatVttTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.000`;
}

function toWebVtt(segments: TranscriptSegment[]): string {
  const blocks = segments.map(
    (seg) =>
      `${formatVttTimestamp(seg.startSeconds)} --> ${formatVttTimestamp(Math.max(seg.startSeconds + 1, seg.endSeconds))}\n${seg.text}`,
  );
  return `WEBVTT\n\n${blocks.join('\n\n')}`;
}

interface TranscribeApiResponse {
  id?: string;
  videoId?: string;
  language?: string | null;
  source?: string;
  segments?: TranscriptSegment[];
  createdAt?: string;
  provider?: string;
  model?: string;
  cached?: boolean;
  transcript?: {
    videoId?: string;
    language?: string | null;
    source?: string;
    segments?: TranscriptSegment[];
  };
}

/**
 * Resolves a transcript for a video: an imported, Gemini-transcribed, or
 * pasted transcript wins, then the bundled demo transcript. Without one,
 * Mind AI offers automatic Gemini transcription or honest metadata-only analysis.
 */
export function useTranscript(videoId: string, options?: UseTranscriptOptions) {
  const stored = useLibraryStore((state) => state.transcripts[videoId]);
  const saveTranscript = useLibraryStore((state) => state.saveTranscript);
  const removeTranscript = useLibraryStore((state) => state.removeTranscript);
  const showToast = useUiStore((state) => state.showToast);
  const [importing, setImporting] = useState(false);
  const [fetchingOfficial, setFetchingOfficial] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const [officialNotice, setOfficialNotice] = useState<OfficialCaptionNotice | null>(null);
  const [geminiFlag, setGeminiFlag] = useState(() => readGeminiFlag(videoId));

  const transcribingRef = useRef(false);
  const autoAttemptedRef = useRef<Set<string>>(new Set());
  const latestVideoRef = useRef(options?.video);
  latestVideoRef.current = options?.video;

  useEffect(() => {
    setTranscribeError(null);
    setOfficialNotice(null);
    setGeminiFlag(readGeminiFlag(videoId));
  }, [videoId]);

  const transcript: Transcript | null = stored ?? transcriptFor(videoId);
  const hasTranscript = transcriptIsUsable(transcript);
  const transcribedWithGemini =
    hasTranscript &&
    (geminiFlag || (transcript?.source as string | undefined) === 'gemini');

  // Auto-fetch saved transcript from backend when server + session are active and none is stored locally yet.
  useEffect(() => {
    if (!videoId || stored || !getIsApiConfigured()) return;
    let active = true;
    void (async () => {
      const token = await getAccessToken();
      if (!token || !active) return;
      try {
        const remote = await apiRequest<{
          segments?: TranscriptSegment[];
          language?: string | null;
          source?: Transcript['source'];
          provider?: string;
        }>(`/v1/transcripts/${encodeURIComponent(videoId)}`, { auth: true });
        if (!active || !Array.isArray(remote.segments) || remote.segments.length === 0) return;
        if (remote.provider === 'gemini' || (remote.source as string | undefined) === 'gemini') {
          writeGeminiFlag(videoId, true);
          setGeminiFlag(true);
        }
        saveTranscript({
          videoId,
          source: remote.source ?? 'user_provided',
          language: remote.language ?? 'pt-BR',
          segments: remote.segments,
        });
      } catch {
        // No saved remote transcript yet (404) or offline: keep local state quietly.
      }
    })();
    return () => {
      active = false;
    };
  }, [saveTranscript, stored, videoId]);

  const transcribeWithGemini = useCallback(
    async (callOptions?: TranscribeWithGeminiOptions): Promise<Transcript | null> => {
      if (!videoId) return null;

      const existingInFlight = !callOptions?.force ? inFlightTranscriptions.get(videoId) : undefined;
      if (existingInFlight) {
        transcribingRef.current = true;
        setTranscribing(true);
        setTranscribeError(null);
        try {
          return await existingInFlight;
        } finally {
          transcribingRef.current = false;
          setTranscribing(false);
        }
      }

      if (transcribingRef.current) return null;

      if (!getIsApiConfigured()) {
        setTranscribeError('Conecte o Servidor MIND em Configurações para transcrever com Gemini.');
        return null;
      }

      const targetVideo = callOptions?.video ?? latestVideoRef.current;
      const youtubeId = extractYoutubeId(videoId, targetVideo?.youtubeId);
      const videoMeta = buildTranscribeVideoMeta(targetVideo);

      transcribingRef.current = true;
      setTranscribing(true);
      setTranscribeError(null);
      setOfficialNotice(null);

      const task = (async (): Promise<Transcript | null> => {
        try {
          const token = await getAccessToken();
          const response = await apiRequest<TranscribeApiResponse>('/v1/transcripts/transcribe', {
            method: 'POST',
            auth: Boolean(token),
            body: JSON.stringify({
              videoId,
              ...(youtubeId ? { youtubeId } : {}),
              ...(videoMeta ? { videoMeta } : {}),
              ...(callOptions?.force ? { force: true } : {}),
            }),
          });

          const rawSegments = response.segments ?? response.transcript?.segments ?? [];
          const segments = rawSegments
            .filter((seg) => Boolean(seg && typeof seg.text === 'string' && seg.text.trim().length > 0))
            .map((seg, index) => {
              const start =
                typeof seg.startSeconds === 'number' && Number.isFinite(seg.startSeconds)
                  ? Math.max(0, seg.startSeconds)
                  : index * 10;
              const end =
                typeof seg.endSeconds === 'number' && Number.isFinite(seg.endSeconds)
                  ? Math.max(start + 1, seg.endSeconds)
                  : start + 10;
              return {
                startSeconds: start,
                endSeconds: end,
                text: seg.text.trim(),
              };
            });

          if (segments.length === 0) {
            setTranscribeError('Não foi possível extrair trechos falados deste vídeo.');
            return null;
          }

          const resolvedSource = (response.source ?? response.transcript?.source ?? 'official') as Transcript['source'];
          const resolvedLanguage = response.language ?? response.transcript?.language ?? 'pt-BR';
          const saved: Transcript = {
            videoId: response.videoId || videoId,
            source: resolvedSource,
            language: resolvedLanguage,
            segments,
          };

          const usedGemini = !response.provider || response.provider === 'gemini' || response.source === 'gemini';
          if (usedGemini) {
            writeGeminiFlag(videoId, true);
            if (saved.videoId !== videoId) writeGeminiFlag(saved.videoId, true);
            setGeminiFlag(true);
          }

          saveTranscript(saved);
          return saved;
        } catch (error) {
          let message = 'Não foi possível transcrever o vídeo com Gemini.';
          if (error instanceof ApiError) {
            if (error.status === 503 || error.code === 'provider_not_configured') {
              message = error.setupHint
                ? `${error.message} ${error.setupHint}`
                : 'Provedor Gemini não configurado no servidor MIND.';
            } else if (error.status === 429) {
              message = 'Limite temporário de transcrições atingido. Tente novamente em instantes.';
            } else if (error.message) {
              message = error.message;
            }
          } else {
            message = 'Sem conexão com o Servidor MIND para transcrever este vídeo.';
          }
          setTranscribeError(message);
          return null;
        } finally {
          inFlightTranscriptions.delete(videoId);
          transcribingRef.current = false;
          setTranscribing(false);
        }
      })();

      inFlightTranscriptions.set(videoId, task);
      return task;
    },
    [saveTranscript, videoId],
  );

  const autoTranscribe = Boolean(options?.autoTranscribe);
  const resolvedYoutubeId = extractYoutubeId(videoId, options?.video?.youtubeId);

  useEffect(() => {
    if (!autoTranscribe) return;
    if (!videoId || stored || transcriptFor(videoId)) return;
    if (!getIsApiConfigured() || !resolvedYoutubeId) return;
    if (autoAttemptedRef.current.has(videoId)) return;
    if (transcribingRef.current) return;

    autoAttemptedRef.current.add(videoId);
    void transcribeWithGemini();
  }, [autoTranscribe, resolvedYoutubeId, stored, transcribeWithGemini, videoId]);

  const importFile = useCallback(async () => {
    setImporting(true);
    setOfficialNotice(null);
    setTranscribeError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'application/x-subrip', 'text/vtt', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const content = await new File(asset.uri).text();
      if (content.length > 2_000_000) {
        showToast('Arquivo de legenda muito grande (máximo 2 MB).', 'error');
        return;
      }
      const parsed = parseSubtitles(content);
      if (!parsed) {
        showToast('Não consegui ler esse arquivo como SRT/VTT.', 'error');
        return;
      }
      writeGeminiFlag(videoId, false);
      setGeminiFlag(false);
      saveTranscript({
        videoId,
        source: 'user_provided',
        language: 'pt-BR',
        segments: parsed.segments,
      });
      void pushTranscriptUpload(videoId, content, 'pt-BR');
      showToast(`Transcrição importada (${parsed.segments.length} trechos).`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Falha ao importar a transcrição.', 'error');
    } finally {
      setImporting(false);
    }
  }, [saveTranscript, showToast, videoId]);

  const importPastedText = useCallback(
    async (raw: string): Promise<boolean> => {
      const trimmed = raw.trim();
      if (trimmed.length < 10) {
        showToast('Cole pelo menos uma frase da transcrição ou conteúdo SRT/VTT.', 'error');
        return false;
      }
      if (trimmed.length > 2_000_000) {
        showToast('Transcrição muito grande (máximo 2 MB).', 'error');
        return false;
      }

      const parsed = parseSubtitles(trimmed);
      const segments = parsed ? parsed.segments : parsePlainOrTimestampedTranscript(trimmed);
      if (segments.length === 0) {
        showToast('Não foi possível extrair trechos da transcrição.', 'error');
        return false;
      }

      setOfficialNotice(null);
      setTranscribeError(null);
      writeGeminiFlag(videoId, false);
      setGeminiFlag(false);
      saveTranscript({
        videoId,
        source: 'user_provided',
        language: 'pt-BR',
        segments,
      });

      const vttContent = parsed ? trimmed : toWebVtt(segments);
      void pushTranscriptUpload(videoId, vttContent, 'pt-BR');
      showToast(`Transcrição salva (${segments.length} trechos).`);
      return true;
    },
    [saveTranscript, showToast, videoId],
  );

  const fetchOfficialCaptions = useCallback(
    async (youtubeId?: string): Promise<boolean> => {
      if (!videoId) return false;
      if (!getIsApiConfigured()) {
        const message =
          'Servidor do MIND não conectado. Configure a URL em Configurações → Servidor MIND ou cole/importe a transcrição.';
        setOfficialNotice({ kind: 'info', message });
        showToast(message);
        return false;
      }
      const token = await getAccessToken();
      if (!token) {
        const message =
          'Entre na sua conta MIND e conecte o YouTube (OAuth) no Perfil para buscar legendas oficiais de vídeos do seu próprio canal.';
        setOfficialNotice({ kind: 'info', message });
        showToast(message);
        return false;
      }

      setFetchingOfficial(true);
      setOfficialNotice(null);
      setTranscribeError(null);
      try {
        const targetId = youtubeId ?? (videoId.startsWith('yt-') ? videoId.slice(3) : videoId);
        const response = await apiRequest<{
          segments?: TranscriptSegment[];
          language?: string | null;
          content?: string;
          transcript?: { segments?: TranscriptSegment[]; language?: string | null };
        }>(`/v1/integrations/youtube/captions/${encodeURIComponent(targetId)}`, {
          method: 'POST',
          auth: true,
          body: JSON.stringify({}),
        });

        const parsedFromContent =
          typeof response.content === 'string' && response.content.trim()
            ? parseSubtitles(response.content)?.segments
            : undefined;
        const segments = (response.segments ?? response.transcript?.segments ?? parsedFromContent ?? []).filter(
          (segment) => Boolean(segment?.text?.trim()),
        );

        if (segments.length === 0) {
          const message =
            'Nenhuma legenda oficial disponível via OAuth para este vídeo. Cole a transcrição ou importe um arquivo SRT/VTT.';
          setOfficialNotice({ kind: 'info', message });
          showToast(message);
          return false;
        }

        const language = response.language ?? response.transcript?.language ?? 'pt-BR';
        writeGeminiFlag(videoId, false);
        setGeminiFlag(false);
        saveTranscript({
          videoId,
          source: 'official',
          language,
          segments,
        });
        const message = `Legenda oficial carregada (${segments.length} trechos).`;
        setOfficialNotice({ kind: 'success', message });
        showToast(message);
        return true;
      } catch (error) {
        let message =
          'Não foi possível buscar a legenda oficial via OAuth. Para vídeos de terceiros, cole a transcrição ou importe um arquivo SRT/VTT.';
        if (error instanceof ApiError) {
          if (error.status === 409 || error.code === 'youtube_not_connected') {
            message =
              'Conta do YouTube não conectada via OAuth. Conecte sua conta no Perfil ou use "Colar transcrição" / "Importar SRT/VTT".';
          } else if (
            error.status === 403 ||
            error.code === 'captions_forbidden_third_party' ||
            error.code === 'youtube_caption_forbidden' ||
            /third.?party|terceiro|owner|permission|forbidden|próprio canal/i.test(error.message)
          ) {
            message =
              'A API oficial do YouTube (captions.download) libera legendas OAuth apenas para vídeos do seu próprio canal. Para vídeos de terceiros, cole a transcrição ou importe um arquivo SRT/VTT.';
          } else if (error.status === 401) {
            message = 'Sessão expirada ou não autenticada. Entre na sua conta MIND para usar legendas via OAuth.';
          } else if (error.code === 'captions_not_found' || error.status === 404 || error.status === 501) {
            message =
              'Nenhuma faixa de legenda oficial encontrada para este vídeo via OAuth. Cole a transcrição ou importe um arquivo SRT/VTT.';
          } else if (error.status === 503 || error.code === 'youtube_captions_unsupported') {
            message =
              'Integração OAuth do YouTube não configurada no servidor. Use "Colar transcrição" ou "Importar SRT/VTT".';
          } else if (error.message) {
            message = error.message;
          }
        }
        setOfficialNotice({ kind: 'error', message });
        showToast(message, 'error');
        return false;
      } finally {
        setFetchingOfficial(false);
      }
    },
    [saveTranscript, showToast, videoId],
  );

  const clearTranscript = useCallback(() => {
    setOfficialNotice(null);
    setTranscribeError(null);
    writeGeminiFlag(videoId, false);
    setGeminiFlag(false);
    removeTranscript(videoId);
    showToast('Transcrição removida.');
  }, [removeTranscript, showToast, videoId]);

  return {
    transcript,
    hasTranscript,
    importing,
    fetchingOfficial,
    transcribing,
    transcribeError,
    transcribedWithGemini,
    officialNotice,
    importFile,
    importPastedText,
    fetchOfficialCaptions,
    transcribeWithGemini,
    clearTranscript,
  };
}
