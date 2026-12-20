import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { AiFailure, MindMapDraft, Transcript } from '@mind/core';
import { colors } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { MindMapCanvas } from '@/components/content/MindMapCanvas';
import { aiMindMap, type AiVideoContext } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { uid } from '@/lib/format';

interface Props {
  videoId: string;
  categoryId?: string;
  transcript: Transcript | null;
  video?: AiVideoContext;
  autoRun?: boolean;
}

export function MindMapPanel({ videoId, categoryId, transcript, video, autoRun }: Props) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState<MindMapDraft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const autoRanRef = useRef(false);
  const addMindMap = useLibraryStore((state) => state.addMindMap);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);

  const generate = async () => {
    setLoading(true);
    setError(null);
    setSavedId(null);
    const outcome = await aiMindMap(transcript, videoId, video);
    setLoading(false);
    if (outcome.ok) {
      setDraft(outcome.value);
      setNotice(outcome.grounding === 'metadata_only' || outcome.mode === 'local_extractive' ? outcome.notice : null);
    } else {
      setError(outcome.error);
    }
  };

  useEffect(() => {
    if (autoRun && !autoRanRef.current) {
      autoRanRef.current = true;
      void generate();
    }
  }, [autoRun]);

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
    const reward = award({
      activity: 'mindmap',
      contentId: map.id,
      ...(categoryId ? { categoryId } : {}),
    });
    if (reward.ok && reward.granted) {
      showToast(`Mapa salvo: +${reward.granted.xp} XP · +${reward.granted.coins} moedas`, 'reward');
    } else {
      showToast('Mapa mental salvo.');
    }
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
        {transcript
          ? 'Um mapa conecta ideias. Ele não substitui o vídeo: mostra o que você já consegue relacionar.'
          : 'Sem transcrição, o mapa preliminar usa apenas os conceitos declarados no título e na descrição.'}
      </Text>
      <Button label={loading ? 'Gerando…' : draft ? 'Gerar novamente' : 'Gerar mapa mental'} onPress={() => void generate()} disabled={loading} />
      {notice ? (
        <Text variant="caption" color={colors.textMuted}>{notice}</Text>
      ) : null}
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
