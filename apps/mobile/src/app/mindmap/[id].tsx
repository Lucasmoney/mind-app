import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Maximize2, Plus, Share2, Trash2 } from 'lucide-react-native';
import { colors, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { MindMapCanvas } from '@/components/content/MindMapCanvas';
import { MindMapFullscreenModal } from '@/components/content/MindMapFullscreenModal';
import { useLibraryStore } from '@/state/library';
import { uid } from '@/lib/format';

export default function MindMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const updateMindMap = useLibraryStore((state) => state.updateMindMap);
  const deleteMindMap = useLibraryStore((state) => state.deleteMindMap);
  const map = mindmaps.find((item) => item.id === id);

  const [label, setLabel] = useState('');
  const [parentId, setParentId] = useState<string | undefined>(undefined);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  if (!map) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Mapa não encontrado" description="Ele pode ter sido excluído." />
      </Screen>
    );
  }

  const canvasWidth = Math.max(280, Math.min(width - 40, 560));
  const effectiveParent =
    (parentId && map.nodes.some((n) => n.id === parentId) ? parentId : undefined) ?? map.nodes[0]?.id;

  const handleSelectCanvasNode = (nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    if (nodeId) {
      setParentId(nodeId);
    }
  };

  const addNode = () => {
    if (!label.trim()) return;
    const node = { id: uid('node'), label: label.trim(), parentId: effectiveParent };
    updateMindMap(map.id, {
      nodes: [...map.nodes, node],
      edges: [
        ...map.edges,
        ...(effectiveParent ? [{ id: uid('edge'), from: effectiveParent, to: node.id }] : []),
      ],
    });
    setLabel('');
    setSelectedNodeId(node.id);
  };

  const removeNode = (nodeId: string) => {
    if (map.nodes.length <= 1) return;
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    if (parentId === nodeId) setParentId(undefined);
    updateMindMap(map.id, {
      nodes: map.nodes.filter((node) => node.id !== nodeId),
      edges: map.edges.filter((edge) => edge.from !== nodeId && edge.to !== nodeId),
    });
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Mapa mental · {map.nodes.length} ideias</Text>
          <Text variant="small" numberOfLines={1}>{map.title}</Text>
        </View>
        <IconButton
          accessibilityLabel="Expandir mapa"
          icon={<Maximize2 size={18} color={colors.textSecondary} strokeWidth={1.5} />}
          onPress={() => setFullscreenOpen(true)}
        />
        <IconButton
          accessibilityLabel="Compartilhar mapa"
          icon={<Share2 size={18} color={colors.textSecondary} strokeWidth={1.5} />}
          onPress={() =>
            void Share.share({
              message: `${map.title}\n\n${map.nodes.map((node) => `• ${node.label}`).join('\n')}`,
            })
          }
        />
        <IconButton
          accessibilityLabel="Excluir mapa"
          icon={<Trash2 size={18} color={colors.danger} strokeWidth={1.5} />}
          onPress={() =>
            Alert.alert('Excluir mapa?', 'Não pode ser desfeito.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir',
                style: 'destructive',
                onPress: () => {
                  deleteMindMap(map.id);
                  router.back();
                },
              },
            ])
          }
        />
      </View>

      <Field
        value={map.title}
        onChangeText={(title) => updateMindMap(map.id, { title })}
        placeholder="Título do mapa"
        containerStyle={{ marginTop: 14 }}
      />

      <View
        style={{
          marginTop: 14,
          borderWidth: 1,
          borderColor: '#262626',
          borderRadius: radius.md,
          overflow: 'hidden',
          backgroundColor: '#080808',
          alignSelf: 'center',
        }}
      >
        <MindMapCanvas
          nodes={map.nodes}
          edges={map.edges}
          width={canvasWidth}
          height={430}
          interactive
          selectedNodeId={selectedNodeId}
          onSelectNode={handleSelectCanvasNode}
          onExpandFullscreen={() => setFullscreenOpen(true)}
        />
      </View>
      <Text variant="caption" color={colors.textMuted} style={{ marginTop: 8 }}>
        Arraste para mover, faça pinça para zoom e toque em um nó para inspecionar ou adicionar ramificações.
      </Text>

      <View style={{ marginTop: 20, gap: 10 }}>
        <Text variant="micro" color={colors.textMuted}>ADICIONAR NÓ</Text>
        <Field value={label} onChangeText={setLabel} placeholder="Nova ideia" maxLength={60} onSubmitEditing={addNode} returnKeyType="done" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {map.nodes.map((node) => (
            <Chip
              key={node.id}
              label={node.label.slice(0, 22)}
              selected={effectiveParent === node.id}
              onPress={() => {
                setParentId(node.id);
                setSelectedNodeId(node.id);
              }}
            />
          ))}
        </ScrollView>
        <Button label="Adicionar" size="sm" variant="secondary" icon={<Plus size={13} color={colors.text} />} onPress={addNode} disabled={!label.trim()} />
      </View>

      <View style={{ marginTop: 22, gap: 8 }}>
        <Text variant="micro" color={colors.textMuted}>NÓS ({map.nodes.length})</Text>
        {map.nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          return (
            <Pressable
              key={node.id}
              onPress={() => handleSelectCanvasNode(node.id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 9,
                paddingHorizontal: 6,
                borderBottomWidth: 1,
                borderBottomColor: colors.line,
                backgroundColor: isSelected ? '#111111' : 'transparent',
                borderRadius: 6,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="small" color={isSelected ? '#FFFFFF' : colors.textSecondary} numberOfLines={1}>
                  {node.label}
                </Text>
                {node.note ? (
                  <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                    {node.note}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => removeNode(node.id)} hitSlop={8} accessibilityLabel={`Remover ${node.label}`}>
                <Trash2 size={13} color={colors.textMuted} strokeWidth={1.5} />
              </Pressable>
            </Pressable>
          );
        })}
      </View>

      <MindMapFullscreenModal
        visible={fullscreenOpen}
        title={map.title || 'Mapa mental'}
        nodes={map.nodes}
        edges={map.edges}
        selectedNodeId={selectedNodeId}
        onSelectNode={handleSelectCanvasNode}
        onClose={() => setFullscreenOpen(false)}
      />
    </Screen>
  );
}
