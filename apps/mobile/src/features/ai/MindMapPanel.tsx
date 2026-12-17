import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { AiFailure, MindMapDraft, Transcript } from '@mind/core';
import { colors } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { MindMapCanvas } from '@/components/content/MindMapCanvas';
import { aiMindMap } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { uid } from '@/lib/format';

interface Props {
  videoId: string;
  transcript: Transcript;
}

export function MindMapPanel({ videoId, transcript }: Props) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState<MindMapDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const addMindMap = useLibraryStore((state) => state.addMindMap);
  const showToast = useUiStore((state) => state.showToast);

  const generate = async () => {
    setLoading(true);
    setError(null);
    setSavedId(null);
    const outcome = await aiMindMap(transcript);
    setLoading(false);
    if (outcome.ok) setDraft(outcome.value);
    else setError(outcome.error);
  };

  const save = () => {
    if (!draft) return;
    const map = addMindMap({
      videoId,
      title: draft.title || 'Mapa mental',
      nodes: draft.nodes.map((node) => ({ ...node })),
      edges: draft.edges,
      source: 'ai',
    });
    setSavedId(map.id);
    showToast('Mapa mental salvo.');
  };

  const createManual = () => {
    const map = addMindMap({
      videoId,
      title: 'Mapa manual',
      nodes: [{ id: uid('node'), label: 'Ideia central' }],
      edges: [],
      source: 'user',
    });
    router.push({ pathname: '/mindmap/[id]', params: { id: map.id } });
  };

  const canvasWidth = Math.min(width - 40, 420);

  return (
    <View style={{ gap: 16 }}>
      <Text variant="small" color={colors.textMuted}>
        Um mapa conecta ideias. Ele não substitui o vídeo: mostra o que você já consegue relacionar.
      </Text>
      <Button label={loading ? 'Gerando…' : draft ? 'Gerar novamente' : 'Gerar mapa mental'} onPress={() => void generate()} disabled={loading} />
      {error ? <AiErrorNotice error={error} /> : null}

      {draft ? (
        <View style={{ gap: 12 }}>
          <View style={{ alignSelf: 'center', borderWidth: 1, borderColor: '#1E1E1E', borderRadius: 12, overflow: 'hidden' }}>
            <MindMapCanvas nodes={draft.nodes} edges={draft.edges} width={canvasWidth} height={320} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button label={savedId ? 'Salvo' : 'Salvar mapa'} size="sm" onPress={save} disabled={Boolean(savedId)} />
            {savedId ? (
              <Button
                label="Abrir mapa"
                size="sm"
                variant="secondary"
                onPress={() => router.push({ pathname: '/mindmap/[id]', params: { id: savedId } })}
              />
            ) : null}
            <Button label="Criar manual" size="sm" variant="ghost" onPress={createManual} />
          </View>
        </View>
      ) : (
        <Button label="Criar mapa manual" size="sm" variant="secondary" onPress={createManual} />
      )}
    </View>
  );
}
