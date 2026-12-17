import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { layoutMindMap, type MindMapEdge, type MindMapNode } from '@mind/core';
import { colors, fonts } from '@/design/tokens';
import { Text } from '@/components/ui/Text';

interface MindMapCanvasProps {
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  width: number;
  height?: number;
}

/**
 * Renders the pure radial layout from @mind/core. Edges live in SVG, labels
 * are real React Native text so they wrap and scale with accessibility
 * settings.
 */
export function MindMapCanvas({ nodes, edges, width, height = 380 }: MindMapCanvasProps) {
  const positioned = layoutMindMap(nodes, edges, { width, height });
  const byId = new Map(positioned.map((node) => [node.id, node]));
  const rootId = positioned.find((node) => node.depth === 0)?.id;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        <Circle cx={width / 2} cy={height / 2} r={26} stroke="#1A1A1A" strokeWidth={0.8} fill="none" />
        {edges.map((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;
          const midX = (from.x + to.x) / 2;
          const midY = (from.y + to.y) / 2;
          return (
            <Path
              key={edge.id}
              d={`M ${from.x} ${from.y} Q ${midX} ${midY - 8} ${to.x} ${to.y}`}
              stroke="#2E2E2E"
              strokeWidth={0.8}
              fill="none"
            />
          );
        })}
        {positioned.map((node) => (
          <Circle
            key={node.id}
            cx={node.x}
            cy={node.y}
            r={node.id === rootId ? 4 : node.depth === 1 ? 2.6 : 1.8}
            fill={node.id === rootId ? colors.text : node.depth === 1 ? colors.textSecondary : colors.textMuted}
          />
        ))}
      </Svg>
      {positioned.map((node) => {
        const isRoot = node.id === rootId;
        const labelWidth = isRoot ? 120 : 92;
        return (
          <View
            key={node.id}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: Math.max(0, Math.min(width - labelWidth, node.x - labelWidth / 2)),
              top: node.y + (isRoot ? 10 : 7),
              width: labelWidth,
              alignItems: 'center',
            }}
          >
            <Text
              numberOfLines={2}
              style={{
                textAlign: 'center',
                fontFamily: isRoot ? fonts.medium : fonts.regular,
                fontSize: isRoot ? 13 : node.depth === 1 ? 11 : 10,
                lineHeight: isRoot ? 17 : 14,
                color: isRoot ? colors.text : node.depth === 1 ? colors.textSecondary : colors.textMuted,
              }}
            >
              {node.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
