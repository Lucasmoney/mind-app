import { useCallback, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import {
  parseSubtitles,
  transcriptIsUsable,
  type Transcript,
  type TranscriptSegment,
} from '@mind/core';
import { transcriptFor } from '@/data/demo/catalog';
import { pushTranscriptUpload } from '@/services/syncBridge';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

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

/**
 * Resolves a transcript for a video: an imported or pasted transcript wins,
 * then the bundled demo transcript. Without one, Mind AI offers honest
 * metadata-only analysis instead of inventing video contents.
 */
export function useTranscript(videoId: string) {
  const stored = useLibraryStore((state) => state.transcripts[videoId]);
  const saveTranscript = useLibraryStore((state) => state.saveTranscript);
  const removeTranscript = useLibraryStore((state) => state.removeTranscript);
  const showToast = useUiStore((state) => state.showToast);
  const [importing, setImporting] = useState(false);

  const transcript: Transcript | null = stored ?? transcriptFor(videoId);

  const importFile = useCallback(async () => {
    setImporting(true);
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

  const clearTranscript = useCallback(() => {
    removeTranscript(videoId);
    showToast('Transcrição removida.');
  }, [removeTranscript, showToast, videoId]);

  return {
    transcript,
    hasTranscript: transcriptIsUsable(transcript),
    importing,
    importFile,
    importPastedText,
    clearTranscript,
  };
}
