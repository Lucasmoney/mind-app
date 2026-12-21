import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';
import { colors, fonts, radius } from '@/design/tokens';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Text } from '@/components/ui/Text';

export interface KnowledgeMapBranchItem {
  id: string;
  label: string;
  level: number;
  progress: number; // 0..1
  evidencePoints: number;
  subcategories: { id: string; title: string }[];
}

interface KnowledgeMapViewProps {
  branches: KnowledgeMapBranchItem[];
  onSelectBranch: (branchId: string) => void;
}

const GOLD = '#C8A96B';
const NODE_RADIUS = 22;
const ROOT_Y = 26;
const FIRST_ROW_Y = 108;
const ROW_STEP_Y = 114;

export function KnowledgeMapView({ branches, onSelectBranch }: KnowledgeMapViewProps) {
  const [canvasWidth, setCanvasWidth] = useState(340);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const columns = 3;
  const rows = Math.max(1, Math.ceil(branches.length / columns));
  const svgHeight = FIRST_ROW_Y + (rows - 1) * ROW_STEP_Y + 62;

  const nodes = useMemo(() => {
    const centerX = canvasWidth / 2;
    const horizontalMargin = Math.max(54, Math.min(68, canvasWidth * 0.17));
    const usableWidth = Math.max(160, canvasWidth - horizontalMargin * 2);

    return branches.map((branch, index) => {
      const row = Math.floor(index / columns);
      const col = index % columns;
      const itemsInRow = Math.min(columns, branches.length - row * columns);
      let x = centerX;
      if (itemsInRow === 2) {
        x = col === 0 ? centerX - usableWidth * 0.3 : centerX + usableWidth * 0.3;
      } else if (itemsInRow >= 3) {
        x = horizontalMargin + (col / (columns - 1)) * usableWidth;
      }
      // Subtle architectural stagger on center column
      const staggerY = itemsInRow === 3 && col === 1 ? 14 : 0;
      const y = FIRST_ROW_Y + row * ROW_STEP_Y + staggerY;
      return { branch, x, y };
    });
  }, [branches, canvasWidth]);

  const selectedNode = useMemo(
    () => nodes.find((item) => item.branch.id === selectedId) ?? null,
    [nodes, selectedId],
  );

  const handleNodePress = (branchId: string) => {
    if (selectedId === branchId) {
      onSelectBranch(branchId);
      return;
    }
    setSelectedId(branchId);
  };

  const rootX = canvasWidth / 2;
  const circumference = 2 * Math.PI * NODE_RADIUS;

  return (
    <View style={styles.container}>
      <View
        style={styles.canvasWrap}
        onLayout={(event) => {
          const measured = Math.round(event.nativeEvent.layout.width);
          if (measured > 0 && measured !== canvasWidth) {
            setCanvasWidth(measured);
          }
        }}
      >
        <Svg width={canvasWidth} height={svgHeight} fill="none">
          {/* Cubic-bezier constellation lines from root to each branch */}
          {nodes.map(({ branch, x, y }) => {
            const isSelected = selectedId === branch.id;
            const y1 = ROOT_Y + 14;
            const y2 = y - NODE_RADIUS - 2;
            const midY = (y1 + y2) / 2;
            return (
              <Path
                key={`edge-${branch.id}`}
                d={`M ${rootX} ${y1} C ${rootX} ${midY}, ${x} ${midY}, ${x} ${y2}`}
                stroke={isSelected ? '#FFFFFF' : '#262626'}
                strokeWidth={isSelected ? 1.2 : 0.9}
              />
            );
          })}

          {/* Root anchor ring */}
          <Circle cx={rootX} cy={ROOT_Y} r={12} fill="#0A0A0A" stroke="#3A3A3A" strokeWidth={0.9} />
          <Circle cx={rootX} cy={ROOT_Y} r={3.5} fill="#FFFFFF" />
          <Line x1={rootX - 24} y1={ROOT_Y} x2={rootX - 15} y2={ROOT_Y} stroke="#1F1F1F" strokeWidth={0.8} />
          <Line x1={rootX + 15} y1={ROOT_Y} x2={rootX + 24} y2={ROOT_Y} stroke="#1F1F1F" strokeWidth={0.8} />

          {/* Branch progress rings */}
          {nodes.map(({ branch, x, y }) => (
            <Path
              key={`ring-${branch.id}`}
              d={`M ${x} ${y - NODE_RADIUS} A ${NODE_RADIUS} ${NODE_RADIUS} 0 1 1 ${x - 0.01} ${y - NODE_RADIUS}`}
              stroke="#1F1F1F"
              strokeWidth={1.2}
              fill="#0A0A0A"
            />
          ))}

          {nodes.map(({ branch, x, y }) => {
            const isSelected = selectedId === branch.id;
            const clampedProgress = Math.max(0, Math.min(1, branch.progress));
            const dashOffset = circumference * (1 - clampedProgress);
            const hasMilestone = branch.level >= 4;

            return (
              <Circle
                key={`arc-${branch.id}`}
                cx={x}
                cy={y}
                r={NODE_RADIUS}
                stroke={isSelected ? '#FFFFFF' : hasMilestone ? GOLD : '#C4C4C4'}
                strokeWidth={isSelected ? 1.8 : 1.4}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                transform={`rotate(-90 ${x} ${y})`}
              />
            );
          })}
        </Svg>

        {/* Root label */}
        <View pointerEvents="none" style={[styles.rootLabelWrap, { left: rootX - 70, top: ROOT_Y + 18 }]}>
          <Text variant="micro" color="#8A8A8A" align="center" style={styles.rootLabel}>
            CONHECIMENTO
          </Text>
        </View>

        {/* Touch-safe node overlays */}
        {nodes.map(({ branch, x, y }) => {
          const isSelected = selectedId === branch.id;
          return (
            <Pressable
              key={`node-${branch.id}`}
              onPress={() => handleNodePress(branch.id)}
              accessibilityRole="button"
              accessibilityLabel={`${branch.label}, nível ${branch.level}`}
              style={({ pressed }) => [
                styles.nodeTouchable,
                {
                  left: x - 48,
                  top: y - 28,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <View style={styles.nodeCircleContent}>
                <Text
                  style={[
                    styles.levelCode,
                    { color: isSelected ? '#FFFFFF' : '#C4C4C4' },
                  ]}
                >
                  Nv. {String(branch.level).padStart(2, '0')}
                </Text>
              </View>
              <Text
                numberOfLines={2}
                align="center"
                style={[
                  styles.branchLabel,
                  { color: isSelected ? '#FFFFFF' : '#BDBDBD' },
                ]}
              >
                {branch.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Inline selected branch preview */}
      {selectedNode ? (
        <View style={styles.previewCard}>
          <View style={styles.previewTop}>
            <View style={styles.previewTitleGroup}>
              <Text variant="bodyStrong" color="#FFFFFF">
                {selectedNode.branch.label}
              </Text>
              <Text variant="caption" color="#8A8A8A" style={styles.tabular}>
                Nível {String(selectedNode.branch.level).padStart(2, '0')} · {selectedNode.branch.evidencePoints} pts
              </Text>
            </View>
            <Pressable
              onPress={() => onSelectBranch(selectedNode.branch.id)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir detalhes de ${selectedNode.branch.label}`}
              style={({ pressed }) => [styles.openBtn, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text variant="caption" color="#FFFFFF" style={styles.openBtnText}>
                Abrir detalhes
              </Text>
              <ArrowRight size={13} color="#FFFFFF" strokeWidth={1.6} />
            </Pressable>
          </View>

          <ProgressBar progress={selectedNode.branch.progress} height={2} />

          {selectedNode.branch.subcategories.length > 0 ? (
            <View style={styles.subList}>
              {selectedNode.branch.subcategories.slice(0, 3).map((sub) => (
                <View key={sub.id} style={styles.subPill}>
                  <View style={styles.subHairline} />
                  <Text variant="caption" color="#C4C4C4" numberOfLines={1}>
                    {sub.title}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <Text variant="caption" color="#8A8A8A" align="center" style={styles.hintText}>
          Toque em uma área da constelação para explorar subtemas.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  canvasWrap: {
    position: 'relative',
    width: '100%',
    backgroundColor: '#0A0A0A',
    borderWidth: 1,
    borderColor: '#1F1F1F',
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  rootLabelWrap: {
    position: 'absolute',
    width: 140,
    alignItems: 'center',
  },
  rootLabel: {
    fontSize: 9,
    letterSpacing: 2,
  },
  nodeTouchable: {
    position: 'absolute',
    width: 96,
    minHeight: 74,
    alignItems: 'center',
  },
  nodeCircleContent: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelCode: {
    fontFamily: fonts.medium,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.4,
  },
  branchLabel: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 14,
  },
  previewCard: {
    backgroundColor: '#0A0A0A',
    borderWidth: 1,
    borderColor: '#1F1F1F',
    borderRadius: radius.lg,
    padding: 14,
    gap: 10,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  previewTitleGroup: {
    flex: 1,
    gap: 2,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: '#111111',
  },
  openBtnText: {
    fontFamily: fonts.medium,
  },
  subList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#1F1F1F',
    backgroundColor: '#050505',
  },
  subHairline: {
    width: 4,
    height: 1,
    backgroundColor: '#555555',
  },
  hintText: {
    paddingVertical: 2,
  },
});
