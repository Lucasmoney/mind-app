import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { VIDEO_BY_ID } from '@/data/demo/catalog';
import { useTranscript } from '@/features/ai/useTranscript';
import { TranscriptGate } from '@/features/ai/TranscriptGate';
import { QuizPanel } from '@/features/ai/QuizPanel';

export default function QuizScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const router = useRouter();
  const video = videoId ? VIDEO_BY_ID[videoId] : undefined;
  const { transcript, importing, importFile } = useTranscript(videoId ?? '');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Quiz</Text>
          <Text variant="small" numberOfLines={1}>{video?.title ?? 'Conteúdo'}</Text>
        </View>
      </View>

      <View style={{ marginTop: 20 }}>
        {!video ? (
          <EmptyState title="Vídeo não encontrado" description="Não há quiz para este conteúdo." />
        ) : transcript && transcript.segments.length > 0 ? (
          <QuizPanel videoId={video.id} transcript={transcript} categoryId={video.categoryIds[0]} />
        ) : (
          <TranscriptGate onImport={() => void importFile()} importing={importing} />
        )}
      </View>
    </Screen>
  );
}
