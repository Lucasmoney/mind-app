import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import {
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileText,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import type { Transcript } from '@mind/core';
import { colors, fonts, radius } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import {
  formatChapterTimestamp,
  parseDescriptionChapters,
  type DescriptionChapter,
} from './metadataFallback';
import type { OfficialCaptionNotice } from './useTranscript';

interface TranscriptPanelProps {
  transcript: Transcript | null;
  hasTranscript: boolean;
  description: string;
  importing: boolean;
  fetchingOfficial: boolean;
  transcribing: boolean;
  transcribeError: string | null;
  transcribedWithGemini?: boolean;
  isApiConfigured: boolean;
  canAutoTranscribe: boolean;
  officialNotice: OfficialCaptionNotice | null;
  isDemo?: boolean;
  onTranscribeWithGemini: () => Promise<unknown> | void;
  onOpenSettings?: () => void;
  onImportFile: () => Promise<void> | void;
  onPasteText: (raw: string) => Promise<boolean> | boolean;
  onFetchOfficial: () => Promise<boolean> | void;
  onClearTranscript?: () => void;
  onOpenTimestamp?: (seconds: number) => void;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function TranscriptPanel({
  transcript,
  hasTranscript,
  description,
  importing,
  fetchingOfficial,
  transcribing,
  transcribeError,
  transcribedWithGemini,
  isApiConfigured,
  canAutoTranscribe,
  officialNotice,
  isDemo,
  onTranscribeWithGemini,
  onOpenSettings,
  onImportFile,
  onPasteText,
  onFetchOfficial,
  onClearTranscript,
  onOpenTimestamp,
}: TranscriptPanelProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [savingPaste, setSavingPaste] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedSeconds, setSelectedSeconds] = useState<number | null>(null);

  const chapters = useMemo(() => parseDescriptionChapters(description), [description]);

  const segments = useMemo(() => transcript?.segments ?? [], [transcript]);

  const filteredSegments = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return segments;
    return segments.filter((segment) => normalizeSearch(segment.text).includes(q));
  }, [query, segments]);

  const closestSegmentStart = useMemo(() => {
    if (selectedSeconds === null || segments.length === 0) return null;
    let best = segments[0]!.startSeconds;
    let bestDiff = Math.abs(best - selectedSeconds);
    for (const seg of segments) {
      const diff = Math.abs(seg.startSeconds - selectedSeconds);
      if (diff < bestDiff) {
        best = seg.startSeconds;
        bestDiff = diff;
      }
    }
    return best;
  }, [selectedSeconds, segments]);

  const submitPaste = async () => {
    if (!pastedText.trim() || savingPaste) return;
    setSavingPaste(true);
    const ok = await onPasteText(pastedText);
    setSavingPaste(false);
    if (ok) {
      setPastedText('');
      setPasteOpen(false);
    }
  };

  const handleChapterPress = (chapter: DescriptionChapter) => {
    setSelectedSeconds(chapter.seconds);
    if (!hasTranscript && onOpenTimestamp) {
      onOpenTimestamp(chapter.seconds);
    }
  };

  const canClear = Boolean(hasTranscript && !isDemo && onClearTranscript);

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 10 }}>
        <Text variant="small" color={colors.textMuted}>
          Transcreva o vídeo automaticamente com Gemini ou adicione a transcrição falada manualmente.
        </Text>

        <Button
          label={transcribing ? 'Transcrevendo vídeo...' : 'Transcrever vídeo automaticamente (Gemini)'}
          variant="primary"
          fullWidth
          disabled={transcribing || (isApiConfigured && !canAutoTranscribe)}
          icon={
            transcribing ? (
              <ActivityIndicator size="small" color={colors.black} />
            ) : (
              <Sparkles size={15} color={colors.black} strokeWidth={1.7} />
            )
          }
          onPress={() => void onTranscribeWithGemini()}
        />

        {transcribing ? (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
            <Text variant="caption" color={colors.textSecondary}>
              Transcrevendo vídeo com Gemini...
            </Text>
          </View>
        ) : null}

        {!isApiConfigured && !transcribeError ? (
          <Notice
            title="Servidor MIND não conectado"
            body="Conecte o Servidor MIND em Configurações para liberar a transcrição automática com Gemini."
            icon={<Settings size={14} color={colors.textMuted} strokeWidth={1.5} />}
            action={
              onOpenSettings ? (
                <Button
                  label="Conectar servidor MIND"
                  size="sm"
                  variant="secondary"
                  onPress={onOpenSettings}
                />
              ) : undefined
            }
          />
        ) : null}

        {isApiConfigured && !canAutoTranscribe && !hasTranscript && !transcribeError ? (
          <Notice
            title="Vídeo sem ID do YouTube"
            body="A transcrição automática com Gemini funciona para vídeos do YouTube. Para este item, cole o texto ou importe um arquivo SRT/VTT."
            icon={<FileText size={14} color={colors.textMuted} strokeWidth={1.5} />}
          />
        ) : null}

        {transcribeError ? (
          <Notice
            tone="attention"
            title="Transcrição automática indisponível"
            body={transcribeError}
            action={
              !isApiConfigured && onOpenSettings ? (
                <Button
                  label="Conectar servidor MIND"
                  size="sm"
                  variant="secondary"
                  onPress={onOpenSettings}
                />
              ) : undefined
            }
          />
        ) : null}

        <View style={styles.actionsRow}>
          <Button
            label="Colar transcrição"
            size="sm"
            variant="secondary"
            icon={<ClipboardPaste size={13} color={colors.text} strokeWidth={1.5} />}
            onPress={() => setPasteOpen(true)}
          />
          <Button
            label={importing ? 'Importando…' : 'Importar SRT/VTT'}
            size="sm"
            variant="secondary"
            disabled={importing}
            icon={<Upload size={13} color={colors.text} strokeWidth={1.5} />}
            onPress={() => void onImportFile()}
          />
          <Button
            label={fetchingOfficial ? 'Buscando…' : 'Buscar legenda oficial (OAuth)'}
            size="sm"
            variant="secondary"
            disabled={fetchingOfficial}
            icon={<Download size={13} color={colors.text} strokeWidth={1.5} />}
            onPress={() => void onFetchOfficial()}
          />
          {canClear ? (
            <Button
              label="Remover"
              size="sm"
              variant="ghost"
              icon={<Trash2 size={13} color={colors.textMuted} strokeWidth={1.5} />}
              onPress={onClearTranscript}
            />
          ) : null}
        </View>
      </View>

      {officialNotice ? (
        <Notice
          tone={officialNotice.kind === 'error' ? 'attention' : 'neutral'}
          title={
            officialNotice.kind === 'success'
              ? 'Legenda oficial (OAuth)'
              : officialNotice.kind === 'error'
                ? 'Legenda oficial indisponível'
                : 'Sobre legendas via OAuth'
          }
          body={officialNotice.message}
        />
      ) : null}

      {chapters.length > 0 ? (
        <View style={styles.sectionBox}>
          <View style={styles.sectionHeader}>
            <Text variant="micro" color={colors.textMuted}>
              CAPÍTULOS DA DESCRIÇÃO OFICIAL
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {chapters.length}
            </Text>
          </View>
          <View style={{ gap: 6 }}>
            {chapters.map((chapter) => {
              const isSelected = selectedSeconds === chapter.seconds;
              return (
                <Pressable
                  key={`${chapter.seconds}-${chapter.title}`}
                  onPress={() => handleChapterPress(chapter)}
                  accessibilityRole="button"
                  accessibilityLabel={`Capítulo ${formatChapterTimestamp(chapter.seconds)} ${chapter.title}`}
                  style={({ pressed }) => [
                    styles.chapterRow,
                    isSelected ? styles.chapterRowActive : null,
                    { opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <Text
                    variant="caption"
                    color={isSelected ? colors.text : colors.textSecondary}
                    style={styles.timestampText}
                  >
                    [{formatChapterTimestamp(chapter.seconds)}]
                  </Text>
                  <Text
                    variant="small"
                    color={isSelected ? colors.text : colors.textSecondary}
                    style={{ flex: 1 }}
                  >
                    {chapter.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {hasTranscript && transcript ? (
        <View style={{ gap: 12 }}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text variant="micro" color={colors.textMuted}>
                TRANSCRIÇÃO SEGMENTADA
              </Text>
              {transcribedWithGemini ? (
                <View style={styles.geminiBadge}>
                  <CheckCircle2 size={11} color={colors.positive} strokeWidth={1.8} />
                  <Text variant="caption" color={colors.textSecondary} style={{ fontSize: 11 }}>
                    Transcrito com Gemini
                  </Text>
                </View>
              ) : null}
            </View>
            <Text variant="caption" color={colors.textMuted}>
              {query.trim()
                ? `${filteredSegments.length} de ${segments.length} trechos`
                : `${segments.length} trechos`}
            </Text>
          </View>

          <Field
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar palavra ou trecho na transcrição..."
            left={<Search size={15} color={colors.textMuted} strokeWidth={1.5} />}
            right={
              query ? (
                <Pressable
                  onPress={() => setQuery('')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Limpar busca"
                >
                  <X size={15} color={colors.textMuted} strokeWidth={1.5} />
                </Pressable>
              ) : null
            }
            returnKeyType="search"
          />

          {filteredSegments.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text variant="small" color={colors.textMuted}>
                Nenhum trecho encontrado para "{query.trim()}".
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {filteredSegments.map((segment, index) => {
                const highlighted =
                  closestSegmentStart !== null && segment.startSeconds === closestSegmentStart;
                return (
                  <Pressable
                    key={`${segment.startSeconds}-${index}`}
                    onPress={onOpenTimestamp ? () => onOpenTimestamp(segment.startSeconds) : undefined}
                    disabled={!onOpenTimestamp}
                    style={({ pressed }) => [
                      styles.segmentRow,
                      highlighted ? styles.segmentRowActive : null,
                      onOpenTimestamp && pressed ? { opacity: 0.75 } : null,
                    ]}
                  >
                    <Text
                      variant="caption"
                      color={highlighted ? colors.text : colors.textSecondary}
                      style={styles.timestampText}
                    >
                      [{formatChapterTimestamp(segment.startSeconds)}]
                    </Text>
                    <Text variant="small" color={colors.text} style={{ flex: 1, lineHeight: 20 }}>
                      {segment.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : !transcribing ? (
        <Notice
          title="Nenhuma transcrição falada salva"
          body="Use Transcrever vídeo automaticamente (Gemini), Colar transcrição, Importar SRT/VTT ou Buscar legenda oficial (OAuth). Você já pode usar Resumo, Explicar melhor, Mapa mental e Aplicar hoje com base nos metadados oficiais."
          icon={<FileText size={15} color={colors.textMuted} strokeWidth={1.5} />}
        />
      ) : null}

      <Sheet visible={pasteOpen} onClose={() => setPasteOpen(false)} title="Colar transcrição">
        <View style={{ gap: 12, paddingBottom: 16 }}>
          <Text variant="caption" color={colors.textMuted}>
            Aceita texto simples, linhas com timestamps (ex.: 01:20 introdução) ou conteúdo completo de um arquivo SRT/VTT.
          </Text>
          <Field
            value={pastedText}
            onChangeText={setPastedText}
            placeholder="Cole aqui a transcrição do vídeo..."
            multiline
            style={{ minHeight: 190 }}
          />
          <Button
            label={savingPaste ? 'Salvando…' : 'Salvar transcrição'}
            disabled={!pastedText.trim() || savingPaste}
            onPress={() => void submitPaste()}
          />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  geminiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sectionBox: {
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chapterRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.transparent,
  },
  chapterRowActive: {
    backgroundColor: colors.raised,
    borderColor: colors.lineStrong,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 12,
  },
  segmentRowActive: {
    borderColor: colors.lineStrong,
    backgroundColor: colors.raised,
  },
  timestampText: {
    fontFamily: fonts.medium,
    fontVariant: ['tabular-nums'],
    minWidth: 54,
    paddingTop: 1,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 16,
    alignItems: 'center',
  },
});
