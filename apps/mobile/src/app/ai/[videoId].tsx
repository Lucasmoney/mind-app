import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Sparkles } from 'lucide-react-native';
import { colors, fonts } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { isApiConfigured } from '@/services/apiClient';
import { useVideo } from '@/features/content/useVideo';
import { useTranscript } from '@/features/ai/useTranscript';
import { TranscriptGate } from '@/features/ai/TranscriptGate';
import { SummaryPanel } from '@/features/ai/SummaryPanel';
import { MindMapPanel } from '@/features/ai/MindMapPanel';
import { ChatPanel } from '@/features/ai/ChatPanel';
import { ExplainPanel } from '@/features/ai/ExplainPanel';
import { QuizPanel } from '@/features/ai/QuizPanel';
import { ApplyPanel } from '@/features/ai/ApplyPanel';

const TABS = [
  { id: 'summary', label: 'Resumo' },
  { id: 'mindmap', label: 'Mapa mental' },
  { id: 'chat', label: 'Chat' },
  { id: 'explain', label: 'Explicar' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'apply', label: 'Aplicar hoje' },
];

export default function AiScreen() {
  const { videoId, tab } = useLocalSearchParams<{ videoId: string; tab?: string }>();
  const router = useRouter();
  const { video, loading: videoLoading } = useVideo(videoId);
  const { transcript, importing, importFile } = useTranscript(videoId ?? '');
  const [active, setActive] = useState(TABS.some((item) => item.id === tab) ? (tab as string) : 'summary');
  const [metadataMode, setMetadataMode] = useState(false);

  if (!video) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState
          title={videoLoading ? 'Carregando…' : 'Vídeo não encontrado'}
          description={videoLoading ? 'Buscando metadados oficiais.' : 'Não há conteúdo para analisar.'}
        />
      </Screen>
    );
  }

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
          <Text variant="caption" style={{ fontFamily: fonts.medium, letterSpacing: 2 }}>MIND AI</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ marginTop: 8, gap: 4 }}>
        <Text variant="subheading" numberOfLines={2}>{video.title}</Text>
        <Text variant="caption" color={colors.textMuted}>
          {video.channelName} · {transcript ? `${transcript.segments.length} trechos de transcrição` : 'sem transcrição'}
        </Text>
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
        {transcript && transcript.segments.length > 0 ? (
          <>
            {active === 'summary' ? <SummaryPanel videoId={video.id} transcript={transcript} categoryId={video.categoryIds[0]} /> : null}
            {active === 'mindmap' ? <MindMapPanel videoId={video.id} transcript={transcript} /> : null}
            {active === 'chat' ? <ChatPanel videoId={video.id} transcript={transcript} /> : null}
            {active === 'explain' ? <ExplainPanel transcript={transcript} /> : null}
            {active === 'quiz' ? <QuizPanel videoId={video.id} transcript={transcript} categoryId={video.categoryIds[0]} /> : null}
            {active === 'apply' ? <ApplyPanel videoId={video.id} transcript={transcript} categoryId={video.categoryIds[0]} /> : null}
          </>
        ) : (
          <>
            <TranscriptGate onImport={() => void importFile()} importing={importing} />
            {active === 'summary' && !video.isDemo && isApiConfigured ? (
              metadataMode ? (
                <View style={{ marginTop: 18, gap: 14 }}>
                  <Notice
                    title="Análise limitada"
                    body="Sem transcrição, o Mind AI analisa apenas o título, o canal e a descrição. Isso não é um resumo do vídeo."
                  />
                  <SummaryPanel videoId={video.id} transcript={null} categoryId={video.categoryIds[0]} />
                </View>
              ) : (
                <Button
                  label="Analisar apenas título e descrição"
                  variant="secondary"
                  size="sm"
                  onPress={() => setMetadataMode(true)}
                  style={{ marginTop: 14 }}
                />
              )
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
