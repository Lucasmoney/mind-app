import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Maximize2 } from 'lucide-react-native';
import type { AiFailure, MindMapDraft, MindMapNode, Transcript } from '@mind/core';
import { colors } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { MindMapCanvas } from '@/components/content/MindMapCanvas';
import { MindMapFullscreenModal } from '@/components/content/MindMapFullscreenModal';
import { aiMindMap, type AiSuccess, type AiVideoContext } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { AiModelBadge } from './AiModelBadge';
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
  const [outcome, setOutcome] = useState<AiSuccess<MindMapDraft> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const autoRanRef = useRef(false);
  const addMindMap = useLibraryStore((state) => state.addMindMap);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);

  const generate = async () => {
    setLoading(true);
    setError(null);
    setSavedId(null);
    setSelectedNodeId(null);
    const res = await aiMindMap(transcript, videoId, video);
    setLoading(false);
    if (res.ok) {
      setOutcome(res);
    } else {
      setError(res.error);
    }
  };

  useEffect(() => {
    if (autoRun && !autoRanRef.current) {
      autoRanRef.current = true;
      void generate();
    }
  }, [autoRun]);

  const draft = outcome?.value ?? null;

  const save = () => {
    if (!draft) return;
    const nodesToSave: MindMapNode[] = draft.nodes.map((node) => {
      const withNote = node as MindMapNode;
      return {
        id: node.id,
        label: node.label,
        ...(node.parentId ? { parentId: node.parentId } : {}),
        ...(typeof withNote.note === 'string' && withNote.note.trim() ? { note: withNote.note.trim() } : {}),
      };
    });
    const map = addMindMap({
      videoId,
      title: draft.title || 'Mapa mental',
      nodes: nodesToSave,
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

  const canvasWidth = Math.max(280, Math.min(width - 40, 520));
  const showNotice = outcome && (outcome.grounding === 'metadata_only' || outcome.mode === 'local_extractive');

  return (
    <View style={{ gap: 16 }}>
      <Text variant="small" color={colors.textMuted}>
        {transcript
          ? 'Um mapa conecta ideias. Arraste para navegar, faça pinça para zoom e toque em qualquer nó para inspecionar.'
          : 'Sem transcrição, o mapa preliminar usa apenas os conceitos declarados no título e na descrição.'}
      </Text>

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button
          label={loading ? 'Gerando…' : draft ? 'Gerar novamente' : 'Gerar mapa mental'}
          onPress={() => void generate()}
          disabled={loading}
        />
        {draft ? (
          <Button
            label="Expandir"
            variant="secondary"
            icon={<Maximize2 size={14} color={colors.text} strokeWidth={1.6} />}
            onPress={() => setFullscreenOpen(true)}
          />
        ) : null}
      </View>

      {error ? <AiErrorNotice error={error} /> : null}

      {outcome && draft ? (
        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <Text variant="caption" color="#B3B3B3">
              {draft.nodes.length} {draft.nodes.length === 1 ? 'ideia conectada' : 'ideias conectadas'}
            </Text>
            <AiModelBadge
              mode={outcome.mode}
              provider={outcome.provider}
              model={outcome.model}
              offlineLabel="Modo local · configurar servidor"
            />
          </View>

          {showNotice ? (
            <Text variant="caption" color={colors.textMuted}>
              {outcome.notice}
            </Text>
          ) : null}

          <View
            style={{
              alignSelf: 'center',
              borderWidth: 1,
              borderColor: '#262626',
              borderRadius: 12,
              overflow: 'hidden',
              backgroundColor: '#080808',
            }}
          >
            <MindMapCanvas
              nodes={draft.nodes}
              edges={draft.edges}
              width={canvasWidth}
              height={390}
              interactive
              selectedNodeId={selectedNodeId}
              onSelectNode={setSelectedNodeId}
              onExpandFullscreen={() => setFullscreenOpen(true)}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button label={savedId ? 'Salvo' : 'Salvar mapa'} size="sm" onPress={save} disabled={Boolean(savedId)} />
            {savedId ? (
              <Button
                label="Abrir editor"
                size="sm"
                variant="secondary"
                onPress={() => router.push({ pathname: '/mindmap/[id]', params: { id: savedId } })}
              />
            ) : null}
            <Button label="Criar manual" size="sm" variant="ghost" onPress={createManual} />
          </View>

          <MindMapFullscreenModal
            visible={fullscreenOpen}
            title={draft.title || 'Mapa mental'}
            nodes={draft.nodes}
            edges={draft.edges}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onClose={() => setFullscreenOpen(false)}
          />
        </View>
      ) : (
        <Button label="Criar mapa manual" size="sm" variant="secondary" onPress={createManual} />
      )}
    </View>
  );
}
