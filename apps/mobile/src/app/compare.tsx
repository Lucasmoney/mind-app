import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, GitCompare } from 'lucide-react-native';
import type { AiFailure, CompareResult, Transcript } from '@mind/core';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { aiCompare } from '@/features/ai/service';
import { AiErrorNotice } from '@/features/ai/AiErrorNotice';
import { VIDEOS, transcriptFor } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';

function Section({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="micro" color={colors.textMuted}>{title.toUpperCase()}</Text>
      {items.map((item) => (
        <Text key={item} variant="small" color={colors.textSecondary}>• {item}</Text>
      ))}
    </View>
  );
}

export default function CompareScreen() {
  const router = useRouter();
  const stored = useLibraryStore((state) => state.transcripts);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [error, setError] = useState<AiFailure | null>(null);
  const [loading, setLoading] = useState(false);
  const [localMode, setLocalMode] = useState(false);

  const transcriptOf = (videoId: string): Transcript | null => stored[videoId] ?? transcriptFor(videoId);
  const available = VIDEOS.filter((video) => transcriptOf(video.id));

  const toggle = (id: string) => {
    setResult(null);
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const compare = async () => {
    const transcripts = selected.map((id) => transcriptOf(id)).filter((item): item is Transcript => Boolean(item));
    setLoading(true);
    setError(null);
    const outcome = await aiCompare(transcripts);
    setLoading(false);
    if (outcome.ok) {
      setResult(outcome.value);
      setLocalMode(outcome.mode === 'local_extractive');
    } else {
      setError(outcome.error);
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Mind AI</Text>
          <Text variant="small">Comparar conteúdos</Text>
        </View>
        <GitCompare size={18} color={colors.textMuted} strokeWidth={1.5} />
      </View>

      <Text variant="small" color={colors.textMuted} style={{ marginTop: 14 }}>
        Escolha dois ou mais vídeos com transcrição. O Mind AI mostra o que se repete, o que diverge e onde as
        abordagens se contradizem.
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {available.map((video) => (
          <Chip key={video.id} label={video.title} selected={selected.includes(video.id)} onPress={() => toggle(video.id)} />
        ))}
      </View>

      {available.length < 2 ? (
        <View style={{ marginTop: 18 }}>
          <Notice
            title="Poucas transcrições disponíveis"
            body="Abra um vídeo, importe um arquivo SRT/VTT ou use um dos conteúdos de demonstração com transcrição."
          />
        </View>
      ) : null}

      <Button
        label={loading ? 'Comparando…' : 'Comparar selecionados'}
        disabled={selected.length < 2 || loading}
        onPress={() => void compare()}
        style={{ marginTop: 18 }}
      />

      {error ? <AiErrorNotice error={error} /> : null}

      {result ? (
        <View style={{ marginTop: 22, gap: 20 }}>
          {localMode ? (
            <Text variant="caption" color={colors.textMuted}>
              Modo local (extrativo): termos em comum e diferenças de vocabulário. Contradições exigem um modelo
              generativo e por isso aparecem vazias.
            </Text>
          ) : null}
          <Section title="Ideias semelhantes" items={result.commonIdeas} />
          <Section title="Diferenças" items={result.differences} />
          <Section title="Contradições" items={result.contradictions} />
          <Section title="Abordagens" items={result.approaches} />
          {result.commonIdeas.length === 0 && result.differences.length === 0 ? (
            <Text variant="caption" color={colors.textMuted}>
              Não houve sinal suficiente para comparar. Tente vídeos mais longos ou com transcrições completas.
            </Text>
          ) : null}
        </View>
      ) : (
        !error && selected.length < 2 ? (
          <EmptyState
            icon={<GitCompare size={22} color={colors.textMuted} strokeWidth={1.4} />}
            title="Selecione pelo menos dois conteúdos"
            description="A comparação é feita somente sobre o que está nas transcrições."
          />
        ) : null
      )}
    </Screen>
  );
}
