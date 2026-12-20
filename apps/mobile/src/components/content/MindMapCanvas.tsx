import { useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { LocateFixed, Maximize2, Minimize2, Minus, Plus, X } from 'lucide-react-native';
import type { MindMapEdge, MindMapNode } from '@mind/core';
import { colors, fonts } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { getSelectedPathNodeIds, layoutDualSidedMindMap, type PositionedTreeNode } from './mindMapLayout';

const MIN_SCALE = 0.45;
const MAX_SCALE = 2.2;
const GOLD_ACCENT = '#C8A858';

interface MindMapCanvasProps {
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  width: number;
  height?: number;
  interactive?: boolean;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string | null) => void;
  onExpandFullscreen?: () => void;
  isFullscreen?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function depthLabel(depth: number): string {
  if (depth === 0) return 'Tema central';
  if (depth === 1) return 'Pilar';
  return 'Detalhe';
}

export function MindMapCanvas({
  nodes,
  edges,
  width,
  height = 380,
  interactive = true,
  selectedNodeId,
  onSelectNode,
  onExpandFullscreen,
  isFullscreen = false,
}: MindMapCanvasProps) {
  const rawPatternId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const dotPatternId = `mindmap-dots-${rawPatternId}`;

  const layout = useMemo(() => layoutDualSidedMindMap(nodes, edges), [nodes, edges]);

  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const activeSelectedId = selectedNodeId !== undefined ? selectedNodeId : internalSelectedId;

  const selectNode = useCallback(
    (nextId: string | null) => {
      if (selectedNodeId === undefined) {
        setInternalSelectedId(nextId);
      }
      onSelectNode?.(nextId);
    },
    [onSelectNode, selectedNodeId],
  );

  const selectedPathIds = useMemo(
    () => getSelectedPathNodeIds(activeSelectedId, layout.parentById),
    [activeSelectedId, layout.parentById],
  );

  const selectedNode: PositionedTreeNode | undefined = useMemo(
    () => (activeSelectedId ? layout.nodes.find((n) => n.id === activeSelectedId) : undefined),
    [activeSelectedId, layout.nodes],
  );

  const computeFitScale = useCallback(() => {
    const pad = 28;
    const availW = Math.max(120, width - pad * 2);
    const availH = Math.max(120, height - pad * 2);
    const fit = Math.min(availW / layout.bounds.width, availH / layout.bounds.height);
    return clamp(fit, MIN_SCALE, 1.08);
  }, [height, layout.bounds.height, layout.bounds.width, width]);

  const initialScale = computeFitScale();
  const transformRef = useRef({ x: 0, y: 0, scale: initialScale });
  const animX = useRef(new Animated.Value(0)).current;
  const animY = useRef(new Animated.Value(0)).current;
  const animScale = useRef(new Animated.Value(initialScale)).current;
  const [zoomPercent, setZoomPercent] = useState(() => Math.round(initialScale * 100));
  const lastZoomPercentRef = useRef(zoomPercent);

  const containerRef = useRef<ComponentRef<typeof View> | null>(null);
  const containerRectRef = useRef({ x: 0, y: 0, w: width, h: height });

  const applyTransform = useCallback(
    (rawX: number, rawY: number, rawScale: number, animated = false) => {
      const nextScale = clamp(rawScale, MIN_SCALE, MAX_SCALE);
      const maxPanX = (layout.bounds.width * nextScale) / 2 + width * 0.35;
      const maxPanY = (layout.bounds.height * nextScale) / 2 + height * 0.35;
      const nextX = clamp(rawX, -maxPanX, maxPanX);
      const nextY = clamp(rawY, -maxPanY, maxPanY);

      transformRef.current = { x: nextX, y: nextY, scale: nextScale };

      const pct = Math.round(nextScale * 100);
      if (pct !== lastZoomPercentRef.current) {
        lastZoomPercentRef.current = pct;
        setZoomPercent(pct);
      }

      if (animated) {
        Animated.parallel([
          Animated.timing(animX, { toValue: nextX, duration: 170, useNativeDriver: true }),
          Animated.timing(animY, { toValue: nextY, duration: 170, useNativeDriver: true }),
          Animated.timing(animScale, { toValue: nextScale, duration: 170, useNativeDriver: true }),
        ]).start();
      } else {
        animX.setValue(nextX);
        animY.setValue(nextY);
        animScale.setValue(nextScale);
      }
    },
    [animScale, animX, animY, height, layout.bounds.height, layout.bounds.width, width],
  );

  // Re-fit view when the map topology or viewport changes significantly.
  const layoutSignature = useMemo(
    () => `${nodes.map((n) => n.id).join('|')}::${edges.map((e) => `${e.from}-${e.to}`).join('|')}::${width}x${height}`,
    [edges, height, nodes, width],
  );

  useEffect(() => {
    const fit = computeFitScale();
    applyTransform(0, 0, fit, false);
  }, [layoutSignature]);

  // Clear invalid selection if node was deleted.
  useEffect(() => {
    if (activeSelectedId && !layout.nodes.some((n) => n.id === activeSelectedId)) {
      selectNode(null);
    }
  }, [activeSelectedId, layout.nodes, selectNode]);

  const gestureStateRef = useRef({
    mode: 'none' as 'none' | 'pan' | 'pinch',
    panBaseX: 0,
    panBaseY: 0,
    panStartDx: 0,
    panStartDy: 0,
    pinchBaseDist: 1,
    pinchBaseScale: 1,
    pinchBaseTx: 0,
    pinchBaseTy: 0,
    pinchBaseMidX: 0,
    pinchBaseMidY: 0,
  });

  const measureContainer = useCallback(() => {
    containerRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      if (Number.isFinite(x) && Number.isFinite(y) && w > 0 && h > 0) {
        containerRectRef.current = { x, y, w, h };
      }
    });
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: (evt) => interactive && evt.nativeEvent.touches.length >= 2,
        onMoveShouldSetPanResponder: (evt, gs) =>
          interactive && (evt.nativeEvent.touches.length >= 2 || Math.hypot(gs.dx, gs.dy) >= 6),
        onMoveShouldSetPanResponderCapture: (evt, gs) =>
          interactive && (evt.nativeEvent.touches.length >= 2 || Math.hypot(gs.dx, gs.dy) >= 6),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt, gs) => {
          measureContainer();
          const touches = evt.nativeEvent.touches;
          const current = transformRef.current;
          if (touches.length >= 2 && touches[0] && touches[1]) {
            const dx = touches[1].pageX - touches[0].pageX;
            const dy = touches[1].pageY - touches[0].pageY;
            gestureStateRef.current = {
              mode: 'pinch',
              panBaseX: current.x,
              panBaseY: current.y,
              panStartDx: gs.dx,
              panStartDy: gs.dy,
              pinchBaseDist: Math.max(10, Math.hypot(dx, dy)),
              pinchBaseScale: current.scale,
              pinchBaseTx: current.x,
              pinchBaseTy: current.y,
              pinchBaseMidX: (touches[0].pageX + touches[1].pageX) / 2,
              pinchBaseMidY: (touches[0].pageY + touches[1].pageY) / 2,
            };
          } else {
            gestureStateRef.current = {
              ...gestureStateRef.current,
              mode: 'pan',
              panBaseX: current.x,
              panBaseY: current.y,
              panStartDx: gs.dx,
              panStartDy: gs.dy,
            };
          }
        },
        onPanResponderMove: (evt, gs) => {
          if (!interactive) return;
          const touches = evt.nativeEvent.touches;
          const g = gestureStateRef.current;
          const current = transformRef.current;

          if (touches.length >= 2 && touches[0] && touches[1]) {
            const dx = touches[1].pageX - touches[0].pageX;
            const dy = touches[1].pageY - touches[0].pageY;
            const dist = Math.max(10, Math.hypot(dx, dy));
            const midX = (touches[0].pageX + touches[1].pageX) / 2;
            const midY = (touches[0].pageY + touches[1].pageY) / 2;

            if (g.mode !== 'pinch') {
              gestureStateRef.current = {
                ...g,
                mode: 'pinch',
                pinchBaseDist: dist,
                pinchBaseScale: current.scale,
                pinchBaseTx: current.x,
                pinchBaseTy: current.y,
                pinchBaseMidX: midX,
                pinchBaseMidY: midY,
              };
              return;
            }

            const rect = containerRectRef.current;
            const centerPageX = rect.x + rect.w / 2;
            const centerPageY = rect.y + rect.h / 2;
            const nextScale = clamp(g.pinchBaseScale * (dist / g.pinchBaseDist), MIN_SCALE, MAX_SCALE);
            const ratio = nextScale / g.pinchBaseScale;
            const m0x = g.pinchBaseMidX - centerPageX;
            const m0y = g.pinchBaseMidY - centerPageY;
            const m1x = midX - centerPageX;
            const m1y = midY - centerPageY;
            const nextX = m1x - (m0x - g.pinchBaseTx) * ratio;
            const nextY = m1y - (m0y - g.pinchBaseTy) * ratio;
            applyTransform(nextX, nextY, nextScale, false);
            return;
          }

          if (g.mode !== 'pan') {
            gestureStateRef.current = {
              ...g,
              mode: 'pan',
              panBaseX: current.x,
              panBaseY: current.y,
              panStartDx: gs.dx,
              panStartDy: gs.dy,
            };
            return;
          }

          applyTransform(
            g.panBaseX + (gs.dx - g.panStartDx),
            g.panBaseY + (gs.dy - g.panStartDy),
            current.scale,
            false,
          );
        },
        onPanResponderRelease: () => {
          gestureStateRef.current.mode = 'none';
        },
        onPanResponderTerminate: () => {
          gestureStateRef.current.mode = 'none';
        },
      }),
    [applyTransform, interactive, measureContainer],
  );

  const handleZoomBy = (factor: number) => {
    const { x, y, scale } = transformRef.current;
    const nextScale = clamp(scale * factor, MIN_SCALE, MAX_SCALE);
    const ratio = nextScale / scale;
    applyTransform(x * ratio, y * ratio, nextScale, true);
  };

  const handleResetView = () => {
    const fit = computeFitScale();
    applyTransform(0, 0, fit, true);
  };

  const worldWidth = layout.bounds.width;
  const worldHeight = layout.bounds.height;
  const offsetX = -layout.bounds.minX;
  const offsetY = -layout.bounds.minY;

  const inactiveEdges = layout.edges.filter(
    (edge) => !(selectedPathIds.has(edge.from) && selectedPathIds.has(edge.to)),
  );
  const activeEdges = layout.edges.filter(
    (edge) => selectedPathIds.has(edge.from) && selectedPathIds.has(edge.to),
  );

  const renderEdgePath = (edge: (typeof layout.edges)[number], active: boolean) => {
    const x1 = edge.fromX + offsetX;
    const y1 = edge.fromY + offsetY;
    const x2 = edge.toX + offsetX;
    const y2 = edge.toY + offsetY;
    const dx = x2 - x1;
    const cx1 = x1 + dx * 0.52;
    const cx2 = x2 - dx * 0.52;
    return (
      <Path
        key={edge.id}
        d={`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
        stroke={active ? GOLD_ACCENT : '#2C2C2C'}
        strokeWidth={active ? 1.8 : 1.15}
        fill="none"
      />
    );
  };

  return (
    <View
      ref={containerRef}
      onLayout={measureContainer}
      style={[styles.viewport, { width, height }]}
      {...panResponder.panHandlers}
    >
      {/* Subtle architectural dot-grid background */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id={dotPatternId} width={22} height={22} patternUnits="userSpaceOnUse">
            <Circle cx={11} cy={11} r={0.95} fill="#151515" />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="#080808" />
        <Rect x={0} y={0} width={width} height={height} fill={`url(#${dotPatternId})`} />
      </Svg>

      {/* Tap background to clear active node selection */}
      {interactive ? (
        <Pressable
          accessibilityLabel="Limpar seleção do mapa mental"
          style={StyleSheet.absoluteFill}
          onPress={() => selectNode(null)}
        />
      ) : null}

      {/* Transformable mind-map world */}
      <Animated.View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: (width - worldWidth) / 2,
          top: (height - worldHeight) / 2,
          width: worldWidth,
          height: worldHeight,
          transform: [{ translateX: animX }, { translateY: animY }, { scale: animScale }],
        }}
      >
        <Svg width={worldWidth} height={worldHeight} style={StyleSheet.absoluteFill} pointerEvents="none">
          {inactiveEdges.map((edge) => renderEdgePath(edge, false))}
          {activeEdges.map((edge) => renderEdgePath(edge, true))}
        </Svg>

        {layout.nodes.map((node) => {
          const isRoot = node.depth === 0;
          const isDepth1 = node.depth === 1;
          const isSelected = activeSelectedId === node.id;
          const isOnPath = selectedPathIds.has(node.id);

          const cardBackground = isRoot ? '#141414' : isDepth1 ? '#111111' : '#0A0A0A';
          const borderColor = isRoot
            ? GOLD_ACCENT
            : isOnPath
              ? GOLD_ACCENT
              : isDepth1
                ? '#333333'
                : '#222222';
          const borderWidth = isRoot || isSelected ? 1.5 : 1;
          const indicatorColor = isOnPath ? GOLD_ACCENT : '#E5E5E5';

          return (
            <Pressable
              key={node.id}
              disabled={!interactive}
              onPress={() => selectNode(isSelected ? null : node.id)}
              accessibilityRole="button"
              accessibilityLabel={`Nó ${node.label}`}
              style={({ pressed }) => [
                styles.nodeCard,
                {
                  left: node.left + offsetX,
                  top: node.top + offsetY,
                  width: node.width,
                  height: node.height,
                  borderRadius: isRoot ? 16 : isDepth1 ? 10 : 8,
                  backgroundColor: cardBackground,
                  borderColor,
                  borderWidth,
                  paddingHorizontal: isRoot ? 16 : isDepth1 ? 14 : 12,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              {isDepth1 ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.depthIndicator,
                    {
                      backgroundColor: indicatorColor,
                      left: node.side === 'left' ? undefined : 0,
                      right: node.side === 'left' ? 0 : undefined,
                    },
                  ]}
                />
              ) : null}
              <Text
                numberOfLines={node.maxLines}
                style={{
                  textAlign: 'center',
                  fontFamily: isRoot || isSelected ? fonts.medium : fonts.regular,
                  fontSize: isRoot ? 13.5 : isDepth1 ? 12 : 11,
                  lineHeight: isRoot ? 18 : isDepth1 ? 16 : 15,
                  color: isRoot || isDepth1 || isOnPath ? '#FFFFFF' : '#D4D4D4',
                }}
              >
                {node.label}
              </Text>
            </Pressable>
          );
        })}
      </Animated.View>

      {/* Quiet floating viewport controls (top-right) */}
      {interactive ? (
        <View style={styles.controlsBar}>
          <Pressable
            accessibilityLabel="Diminuir zoom"
            onPress={() => handleZoomBy(0.8)}
            hitSlop={6}
            style={({ pressed }) => [styles.controlBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Minus size={14} color="#BDBDBD" strokeWidth={1.7} />
          </Pressable>
          <Text style={styles.zoomText}>{zoomPercent}%</Text>
          <Pressable
            accessibilityLabel="Aumentar zoom"
            onPress={() => handleZoomBy(1.25)}
            hitSlop={6}
            style={({ pressed }) => [styles.controlBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Plus size={14} color="#BDBDBD" strokeWidth={1.7} />
          </Pressable>
          <View style={styles.controlDivider} />
          <Pressable
            accessibilityLabel="Centralizar mapa"
            onPress={handleResetView}
            hitSlop={6}
            style={({ pressed }) => [styles.controlBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <LocateFixed size={13.5} color="#BDBDBD" strokeWidth={1.7} />
          </Pressable>
          {onExpandFullscreen ? (
            <>
              <View style={styles.controlDivider} />
              <Pressable
                accessibilityLabel={isFullscreen ? 'Sair da tela cheia' : 'Expandir mapa'}
                onPress={onExpandFullscreen}
                hitSlop={6}
                style={({ pressed }) => [styles.controlBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                {isFullscreen ? (
                  <Minimize2 size={13.5} color="#FFFFFF" strokeWidth={1.7} />
                ) : (
                  <Maximize2 size={13.5} color="#FFFFFF" strokeWidth={1.7} />
                )}
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}

      {/* Sleek node inspector card at bottom when a node is selected */}
      {interactive && selectedNode ? (
        <View style={styles.inspectorCard}>
          <View style={styles.inspectorHeader}>
            <View style={styles.inspectorBadgeRow}>
              <View style={styles.goldDot} />
              <Text variant="micro" color={GOLD_ACCENT} style={styles.inspectorBadgeText}>
                {depthLabel(selectedNode.depth).toUpperCase()}
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Fechar detalhes do nó"
              onPress={() => selectNode(null)}
              hitSlop={8}
            >
              <X size={14} color="#7A7A7A" strokeWidth={1.6} />
            </Pressable>
          </View>
          <Text variant="small" color="#FFFFFF" style={styles.inspectorLabel}>
            {selectedNode.label}
          </Text>
          {selectedNode.note ? (
            <Text variant="caption" color="#B3B3B3" style={styles.inspectorNote}>
              {selectedNode.note}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    backgroundColor: '#080808',
    overflow: 'hidden',
    position: 'relative',
  },
  nodeCard: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  depthIndicator: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    width: 2.5,
    borderRadius: 2,
  },
  controlsBar: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(14, 14, 14, 0.92)',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 999,
    paddingHorizontal: 8,
    height: 32,
    gap: 6,
  },
  controlBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#262626',
  },
  zoomText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: '#B3B3B3',
    minWidth: 34,
    textAlign: 'center',
  },
  inspectorCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(17, 17, 17, 0.96)',
    borderWidth: 1,
    borderColor: '#2E2E2E',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inspectorBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  goldDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: GOLD_ACCENT,
  },
  inspectorBadgeText: {
    letterSpacing: 0.6,
  },
  inspectorLabel: {
    fontFamily: fonts.medium,
    lineHeight: 18,
  },
  inspectorNote: {
    lineHeight: 17,
  },
});
