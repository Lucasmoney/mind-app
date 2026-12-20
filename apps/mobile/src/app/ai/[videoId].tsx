import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, FileText, Sparkles, StickyNote } from 'lucide-react-native';
import { formatTimestamp, type Video } from '@mind/core';
import { colors, fonts, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { useVideo } from '@/features/content/useVideo';
import { useTranscript } from '@/features/ai/useTranscript';
import { TranscriptPanel } from '@/features/ai/TranscriptPanel';
import { SummaryPanel } from '@/features/ai/SummaryPanel';
import { MindMapPanel } from '@/features/ai/MindMapPanel';
import { ChatPanel } from '@/features/ai/ChatPanel';
import { ExplainPanel } from '@/features/ai/ExplainPanel';
import { QuizPanel } from '@/features/ai/QuizPanel';
import { ApplyPanel } from '@/features/ai/ApplyPanel';
import {
  TRANSCRIPT_SOURCE_BADGE,
  type AiVideoContext,
} from '@/features/ai/service';
import { useLibraryStore } from '@/state/library';
import { useEconomyStore } from '@/state/economy';
import { useUiStore } from '@/state/ui';

const TABS = [
  { id: 'summary', label: 'Resumo' },
  { id: 'explain', label: 'Explicar melhor' },
  { id: 'mindmap', label: 'Mapa mental' },
  { id: 'apply', label: 'Aplicar hoje' },
  { id: 'transcript', label: 'Transcrição' },
  { id: 'chat', label: 'Chat contextual' },
  { id: 'quiz', label: 'Quiz' },
];

export default function AiScreen() {
  const params = useLocalSearchParams<{
    videoId: string;
    tab?: string;
    autoRun?: string;
    title?: string;
    channelName?: string;
    description?: string;
    durationSeconds?: string;
  }>();
  const videoId = params.videoId ?? '';
  const router = useRouter();
  const { video: fetchedVideo, loading: videoLoading } = useVideo(videoId);
  const inSaved = useLibraryStore((state) => state.savedVideos.some((item) => item.videoId === videoId));
  const inHistory = useLibraryStore((state) => Boolean(state.progress[videoId]));
  const addNote = useLibraryStore((state) => state.addNote);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);

  const fallbackParamVideo: Video | undefined = useMemo(() => {
    if (!params.title) return undefined;
    return {
      id: videoId,
      ...(videoId.startsWith('yt-') ? { youtubeId: videoId.slice(3) } : {}),
      title: params.title,
      channelId: 'external',
      channelName: params.channelName ?? 'YouTube',
      description: params.description ?? '',
      durationSeconds: Number(params.durationSeconds ?? 0) || 0,
      categoryIds: [],
      kind: 'educational',
      publishedAt: '',
      isShort: false,
      isKids: false,
      clickbaitScore: 0,
      isDemo: false,
    };
  }, [params.channelName, params.description, params.durationSeconds, params.title, videoId]);

  const video: Video | undefined = useMemo(() => {
    if (fetchedVideo) {
      if (!fetchedVideo.description && params.description) {
        return {
          ...fetchedVideo,
          description: params.description,
          durationSeconds: fetchedVideo.durationSeconds || Number(params.durationSeconds ?? 0) || 0,
        };
      }
      return fetchedVideo;
    }
    return fallbackParamVideo;
  }, [fetchedVideo, fallbackParamVideo, params.description, params.durationSeconds]);

  const {
    transcript,
    hasTranscript,
    importing,
    fetchingOfficial,
    officialNotice,
    importFile,
    importPastedText,
    fetchOfficialCaptions,
    clearTranscript,
  } = useTranscript(videoId);

  const requestedTab = TABS.some((item) => item.id === params.tab) ? (params.tab as string) : 'summary';
  const [active, setActive] = useState(requestedTab);
  const [autoRunTarget, setAutoRunTarget] = useState<string | null>(
    params.autoRun === '1' ? requestedTab : null,
  );

  useEffect(() => {
    if (params.tab && TABS.some((item) => item.id === params.tab)) {
      setActive(params.tab);
      if (params.autoRun === '1') {
        setAutoRunTarget(params.tab);
      }
    }
  }, [params.autoRun, params.tab]);

  const [noteSheetOpen, setNoteSheetOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  if (!video) {
    return (
      <Screen>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} />}
          onPress={() => router.back()}
        />
        <EmptyState
          title={videoLoading ? 'Carregando…' : 'Vídeo não encontrado'}
          description={
            videoLoading
              ? 'Buscando metadados públicos do vídeo.'
              : inSaved || inHistory
                ? 'Este vídeo está na sua biblioteca local, mas os metadados públicos não estão disponíveis offline.'
                : 'Não há metadados suficientes para analisar este conteúdo.'
          }
        />
      </Screen>
    );
  }

  const videoContext: AiVideoContext = {
    id: video.id,
    title: video.title,
    channelName: video.channelName,
    description: video.description,
    durationSeconds: video.durationSeconds,
    categoryIds: video.categoryIds,
  };

  const activeTranscript = hasTranscript ? transcript : null;

  const saveQuickNote = () => {
    if (!noteBody.trim()) return;
    const note = addNote({
      videoId: video.id,
      title: noteTitle.trim() || `Anotação: ${video.title}`,
      body: noteBody.trim(),
      tags: ['mind-ai'],
    });
    const reward = award({
      activity: 'note',
      contentId: note.id,
      ...(video.categoryIds[0] ? { categoryId: video.categoryIds[0] } : {}),
    });
    if (reward.ok && reward.granted) {
      showToast(`Anotação salva: +${reward.granted.xp} XP · +${reward.granted.coins} moedas`, 'reward');
    } else {
      showToast('Anotação salva na biblioteca.');
    }
    setNoteTitle('');
    setNoteBody('');
    setNoteSheetOpen(false);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sparkles size={14} color={colors.textSecondary} strokeWidth={1.5} />
          <Text variant="caption" style={{ fontFamily: fonts.medium, letterSpacing: 2 }}>
            MIND AI
          </Text>
        </View>
        <IconButton
          accessibilityLabel="Salvar anotação"
          icon={<StickyNote size={18} color={colors.textSecondary} strokeWidth={1.5} />}
          onPress={() => {
            if (!noteTitle) setNoteTitle(video.title.slice(0, 80));
            setNoteSheetOpen(true);
          }}
        />
      </View>

      <View style={{ marginTop: 8, gap: 6 }}>
        <Text variant="subheading" numberOfLines={2}>
          {video.title}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          {video.channelName}
          {video.durationSeconds > 0 ? ` · ${formatTimestamp(video.durationSeconds)}` : ''}
          {hasTranscript && transcript ? ` · ${transcript.segments.length} trechos` : ' · metadados oficiais'}
        </Text>

        {hasTranscript ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderWidth: 1,
                borderColor: colors.lineStrong,
                borderRadius: radius.pill,
                paddingHorizontal: 10,
                paddingVertical: 4,
                backgroundColor: colors.surface,
              }}
            >
              <CheckCircle2 size={12} color={colors.positive} strokeWidth={1.8} />
              <Text variant="caption" color={colors.textSecondary}>
                {TRANSCRIPT_SOURCE_BADGE}
              </Text>
            </View>
            {active !== 'transcript' ? (
              <Pressable onPress={() => setActive('transcript')} hitSlop={8}>
                <Text variant="caption" color={colors.textMuted}>
                  Ver transcrição
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : active !== 'transcript' ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginTop: 4,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: radius.md,
              backgroundColor: colors.surface,
              paddingHorizontal: 12,
              paddingVertical: 9,
            }}
          >
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <FileText size={13} color={colors.textMuted} strokeWidth={1.5} />
              <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
                Sem transcrição falada — usando título, descrição e capítulos oficiais
              </Text>
            </View>
            <Button
              label="Adicionar transcrição"
              size="sm"
              variant="secondary"
              onPress={() => setActive('transcript')}
            />
          </View>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 20, paddingVertical: 14 }}
        style={{ marginTop: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}
      >
        {TABS.map((item) => {
          const selected = active === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setActive(item.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={{ paddingBottom: 10 }}
            >
              <Text
                variant="small"
                style={{ fontFamily: selected ? fonts.medium : fonts.regular }}
                color={selected ? colors.text : colors.textMuted}
              >
                {item.label}
              </Text>
              <View
                style={{
                  height: 1,
                  backgroundColor: selected ? colors.text : 'transparent',
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: -1,
                }}
              />
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ marginTop: 20 }}>
        {active === 'summary' ? (
          <SummaryPanel
            videoId={video.id}
            transcript={activeTranscript}
            categoryId={video.categoryIds[0]}
            video={videoContext}
            autoRun={autoRunTarget === 'summary'}
          />
        ) : null}
        {active === 'explain' ? (
          <ExplainPanel
            videoId={video.id}
            categoryId={video.categoryIds[0]}
            transcript={activeTranscript}
            video={videoContext}
            autoRun={autoRunTarget === 'explain'}
          />
        ) : null}
        {active === 'mindmap' ? (
          <MindMapPanel
            videoId={video.id}
            categoryId={video.categoryIds[0]}
            transcript={activeTranscript}
            video={videoContext}
            autoRun={autoRunTarget === 'mindmap'}
          />
        ) : null}
        {active === 'apply' ? (
          <ApplyPanel
            videoId={video.id}
            transcript={activeTranscript}
            categoryId={video.categoryIds[0]}
            video={videoContext}
            autoRun={autoRunTarget === 'apply'}
          />
        ) : null}
        {active === 'transcript' ? (
          <TranscriptPanel
            transcript={activeTranscript}
            hasTranscript={hasTranscript}
            description={video.description}
            importing={importing}
            fetchingOfficial={fetchingOfficial}
            officialNotice={officialNotice}
            isDemo={video.isDemo}
            onImportFile={importFile}
            onPasteText={importPastedText}
            onFetchOfficial={() => fetchOfficialCaptions(video.youtubeId)}
            onClearTranscript={clearTranscript}
            onOpenTimestamp={(seconds) =>
              router.push({
                pathname: '/player/[id]',
                params: { id: video.id, startAt: String(Math.floor(seconds)) },
              })
            }
          />
        ) : null}
        {active === 'chat' ? (
          <ChatPanel
            videoId={video.id}
            categoryId={video.categoryIds[0]}
            transcript={activeTranscript}
            video={videoContext}
          />
        ) : null}
        {active === 'quiz' ? (
          <QuizPanel
            videoId={video.id}
            transcript={activeTranscript}
            categoryId={video.categoryIds[0]}
            video={videoContext}
          />
        ) : null}
      </View>

      <Sheet visible={noteSheetOpen} onClose={() => setNoteSheetOpen(false)} title="Salvar anotação">
        <View style={{ gap: 12, paddingBottom: 16 }}>
          <Field
            label="Título"
            value={noteTitle}
            onChangeText={setNoteTitle}
            placeholder="Título da anotação"
            maxLength={120}
          />
          <Field
            label="Anotação"
            value={noteBody}
            onChangeText={setNoteBody}
            placeholder="Escreva com suas palavras o que vale guardar deste vídeo..."
            multiline
            style={{ minHeight: 150 }}
          />
          <Button label="Salvar na biblioteca" onPress={saveQuickNote} disabled={!noteBody.trim()} />
        </View>
      </Sheet>
    </Screen>
  );
}
