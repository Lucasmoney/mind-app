import type { MindMapEdge, MindMapNode } from './types';

/**
 * Pure radial mind-map layout.
 *
 * The app renders this with react-native-svg and persists user-edited
 * positions. Keeping the maths here means it is tested without a device.
 */

export interface MindMapLayoutOptions {
  width: number;
  height: number;
  /** Distance between depth rings. */
  ringGap?: number;
}

export interface PositionedMindMapNode {
  id: string;
  label: string;
  x: number;
  y: number;
  depth: number;
  parentId?: string;
}

interface TreeInfo {
  children: Map<string, string[]>;
  roots: string[];
  leafCount: Map<string, number>;
}

function buildTree(nodes: readonly MindMapNode[], edges: readonly MindMapEdge[]): TreeInfo {
  const ids = new Set(nodes.map((node) => node.id));
  const parentOf = new Map<string, string>();

  for (const node of nodes) {
    if (node.parentId && ids.has(node.parentId) && node.parentId !== node.id) {
      parentOf.set(node.id, node.parentId);
    }
  }
  for (const edge of edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to) continue;
    if (parentOf.has(edge.to)) continue;
    parentOf.set(edge.to, edge.from);
  }

  const children = new Map<string, string[]>();
  for (const node of nodes) children.set(node.id, []);
  for (const [child, parent] of parentOf) children.get(parent)?.push(child);

  const roots = nodes.filter((node) => !parentOf.has(node.id)).map((node) => node.id);
  const leafCount = new Map<string, number>();

  const countLeaves = (id: string, seen: Set<string>): number => {
    if (seen.has(id)) return 1;
    seen.add(id);
    const kids = children.get(id) ?? [];
    if (kids.length === 0) {
      leafCount.set(id, 1);
      return 1;
    }
    const total = kids.reduce((sum, child) => sum + countLeaves(child, seen), 0);
    leafCount.set(id, Math.max(1, total));
    return Math.max(1, total);
  };
  for (const root of roots) countLeaves(root, new Set());

  return { children, roots, leafCount };
}

export function layoutMindMap(
  nodes: readonly MindMapNode[],
  edges: readonly MindMapEdge[],
  options: MindMapLayoutOptions,
): PositionedMindMapNode[] {
  if (nodes.length === 0) return [];
  const { width, height } = options;
  const ringGap = options.ringGap ?? Math.max(56, Math.min(width, height) * 0.17);
  const centerX = width / 2;
  const centerY = height / 2;
  const { children, roots, leafCount } = buildTree(nodes, edges);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const positioned: PositionedMindMapNode[] = [];
  const placed = new Set<string>();

  const rootIds = roots.length > 0 ? roots : [nodes[0]!.id];

  const place = (id: string, depth: number, angleStart: number, angleEnd: number): void => {
    if (placed.has(id)) return;
    placed.add(id);
    const node = byId.get(id);
    if (!node) return;
    const angle = (angleStart + angleEnd) / 2;
    const radius = depth * ringGap;
    positioned.push({
      id,
      label: node.label,
      depth,
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
      ...(node.parentId ? { parentId: node.parentId } : {}),
    });

    const kids = (children.get(id) ?? []).filter((child) => !placed.has(child));
    if (kids.length === 0) return;

    const spans = kids.map((child) => Math.max(1, leafCount.get(child) ?? 1));
    const total = spans.reduce((sum, span) => sum + span, 0);
    const gap = kids.length > 1 ? Math.min(0.18, (angleEnd - angleStart) * 0.02) : 0;
    let cursor = angleStart;

    if (kids.length === 1) {
      // One child goes straight out from the parent, not halfway around a
      // full-circle sector.
      place(kids[0]!, depth + 1, angle - Math.PI / 2, angle + Math.PI / 2);
      return;
    }

    kids.forEach((child, index) => {
      const span = ((angleEnd - angleStart) * (spans[index] ?? 1)) / total;
      const start = cursor + gap / 2;
      const end = cursor + span - gap / 2;
      place(child, depth + 1, start, Math.max(start, end));
      cursor += span;
    });
  };

  if (rootIds.length === 1) {
    place(rootIds[0]!, 0, -Math.PI / 2, (3 * Math.PI) / 2);
  } else {
    // Several roots: one sector each around the centre.
    const sector = (Math.PI * 2) / rootIds.length;
    rootIds.forEach((root, index) => {
      place(root, 0, index * sector, (index + 1) * sector);
    });
  }

  // Disconnected nodes still deserve a place: outer ring, deterministic order.
  const leftovers = nodes.filter((node) => !placed.has(node.id));
  leftovers.forEach((node, index) => {
    const angle = (index / Math.max(1, leftovers.length)) * Math.PI * 2 - Math.PI / 2;
    const depth = 2;
    positioned.push({
      id: node.id,
      label: node.label,
      depth,
      x: centerX + Math.cos(angle) * ringGap * depth,
      y: centerY + Math.sin(angle) * ringGap * depth,
    });
  });

  return positioned;
}
