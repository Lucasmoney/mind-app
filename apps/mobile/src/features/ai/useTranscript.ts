import { useCallback, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { parseSubtitles, transcriptIsUsable, type Transcript } from '@mind/core';
import { transcriptFor } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

/**
 * Resolves a transcript for a video: an imported file wins, then the bundled
 * demo transcript. If neither exists, the AI screen refuses to summarize.
 */
export function useTranscript(videoId: string) {
  const stored = useLibraryStore((state) => state.transcripts[videoId]);
  const saveTranscript = useLibraryStore((state) => state.saveTranscript);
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
      showToast(`Transcrição importada (${parsed.segments.length} trechos).`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Falha ao importar a transcrição.', 'error');
    } finally {
      setImporting(false);
    }
  }, [saveTranscript, showToast, videoId]);

  return {
    transcript,
    hasTranscript: transcriptIsUsable(transcript),
    importing,
    importFile,
  };
}
