import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import type { MindMapEdge, MindMapNode } from '@mind/core';
import { fonts } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { MindMapCanvas } from './MindMapCanvas';

interface MindMapFullscreenModalProps {
  visible: boolean;
  title: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string | null) => void;
  onClose: () => void;
}

export function MindMapFullscreenModal({
  visible,
  title,
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  onClose,
}: MindMapFullscreenModalProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const headerHeight = 54;
  const canvasHeight = Math.max(320, height - insets.top - insets.bottom - headerHeight);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <View style={[styles.header, { height: headerHeight }]}>
          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1}>
              {title || 'Mapa mental'}
            </Text>
            <Text variant="caption" color="#7A7A7A">
              {nodes.length} {nodes.length === 1 ? 'ideia' : 'ideias conectadas'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar tela cheia"
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <X size={16} color="#FFFFFF" strokeWidth={1.7} />
            <Text style={styles.closeLabel}>Fechar</Text>
          </Pressable>
        </View>
        <MindMapCanvas
          nodes={nodes}
          edges={edges}
          width={width}
          height={canvasHeight}
          interactive
          selectedNodeId={selectedNodeId}
          onSelectNode={onSelectNode}
          onExpandFullscreen={onClose}
          isFullscreen
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E1E1E',
    backgroundColor: '#000000',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#111111',
  },
  closeLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
});
