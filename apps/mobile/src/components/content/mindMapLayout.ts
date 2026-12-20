import type { MindMapEdge, MindMapNode } from '@mind/core';

export type MindMapSide = 'center' | 'left' | 'right';

export interface PositionedTreeNode {
  id: string;
  label: string;
  note?: string;
  parentId?: string;
  depth: number;
  side: MindMapSide;
  x: number;
  y: number;
  left: number;
  top: number;
  width: number;
  height: number;
  maxLines: number;
}

export interface PositionedTreeEdge {
  id: string;
  from: string;
  to: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  side: 'left' | 'right';
}

export interface MindMapTreeLayout {
  nodes: PositionedTreeNode[];
  edges: PositionedTreeEdge[];
  rootId: string | null;
  parentById: Record<string, string>;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
}

const HORIZONTAL_GAP = 64;
const VERTICAL_GAP = 14;
const TREE_VERTICAL_GAP = 36;

interface CardMetrics {
  width: number;
  height: number;
  maxLines: number;
}

function estimateLines(text: string, charsPerLine: number, maxLines: number): { lines: number; longestLineChars: number } {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return { lines: 1, longestLineChars: 1 };
  const words = clean.split(' ');
  let lines = 1;
  let currentLen = 0;
  let longest = 0;

  for (const word of words) {
    if (word.length > charsPerLine) {
      if (currentLen > 0) {
        longest = Math.max(longest, currentLen);
        lines += 1;
        currentLen = 0;
      }
      const chunks = Math.ceil(word.length / charsPerLine);
      lines += chunks - 1;
      currentLen = word.length % charsPerLine || charsPerLine;
      longest = Math.max(longest, charsPerLine);
      continue;
    }
    const nextLen = currentLen === 0 ? word.length : currentLen + 1 + word.length;
    if (nextLen <= charsPerLine) {
      currentLen = nextLen;
      longest = Math.max(longest, currentLen);
    } else {
      longest = Math.max(longest, currentLen);
      lines += 1;
      currentLen = word.length;
      longest = Math.max(longest, currentLen);
    }
  }

  return {
    lines: Math.min(maxLines, Math.max(1, lines)),
    longestLineChars: Math.max(longest, Math.min(clean.length, charsPerLine)),
  };
}

function measureCard(label: string, depth: number): CardMetrics {
  const trimmed = label.trim() || 'Ideia';
  if (depth === 0) {
    const minWidth = 150;
    const maxWidth = 196;
    const charWidth = 7.4;
    const horizontalPad = 32;
    const maxCharsPerLine = Math.floor((maxWidth - horizontalPad) / charWidth);
    const maxLines = 4;
    const { lines, longestLineChars } = estimateLines(trimmed, maxCharsPerLine, maxLines);
    const desiredWidth = Math.ceil(longestLineChars * charWidth + horizontalPad);
    const width = Math.max(minWidth, Math.min(maxWidth, desiredWidth));
    const actualCharsPerLine = Math.max(10, Math.floor((width - horizontalPad) / charWidth));
    const finalLines = estimateLines(trimmed, actualCharsPerLine, maxLines).lines;
    const height = Math.max(48, finalLines * 18 + 24);
    return { width, height, maxLines };
  }

  if (depth === 1) {
    const minWidth = 132;
    const maxWidth = 178;
    const charWidth = 6.7;
    const horizontalPad = 28;
    const maxCharsPerLine = Math.floor((maxWidth - horizontalPad) / charWidth);
    const maxLines = 4;
    const { lines, longestLineChars } = estimateLines(trimmed, maxCharsPerLine, maxLines);
    const desiredWidth = Math.ceil(longestLineChars * charWidth + horizontalPad);
    const width = Math.max(minWidth, Math.min(maxWidth, desiredWidth));
    const actualCharsPerLine = Math.max(10, Math.floor((width - horizontalPad) / charWidth));
    const finalLines = estimateLines(trimmed, actualCharsPerLine, maxLines).lines;
    void lines;
    const height = Math.max(40, finalLines * 16 + 20);
    return { width, height, maxLines };
  }

  const minWidth = 120;
  const maxWidth = 168;
  const charWidth = 6.2;
  const horizontalPad = 24;
  const maxCharsPerLine = Math.floor((maxWidth - horizontalPad) / charWidth);
  const maxLines = 4;
  const { longestLineChars } = estimateLines(trimmed, maxCharsPerLine, maxLines);
  const desiredWidth = Math.ceil(longestLineChars * charWidth + horizontalPad);
  const width = Math.max(minWidth, Math.min(maxWidth, desiredWidth));
  const actualCharsPerLine = Math.max(10, Math.floor((width - horizontalPad) / charWidth));
  const finalLines = estimateLines(trimmed, actualCharsPerLine, maxLines).lines;
  const height = Math.max(36, finalLines * 15 + 16);
  return { width, height, maxLines };
}

interface TreeData {
  nodeMap: Map<string, MindMapNode>;
  parentById: Map<string, string>;
  childrenById: Map<string, string[]>;
  roots: string[];
}

function buildTree(nodes: readonly MindMapNode[], edges: readonly MindMapEdge[]): TreeData {
  const nodeMap = new Map<string, MindMapNode>();
  for (const node of nodes) {
    if (!nodeMap.has(node.id)) nodeMap.set(node.id, node);
  }

  const parentById = new Map<string, string>();

  const wouldCreateCycle = (childId: string, candidateParentId: string): boolean => {
    let cursor: string | undefined = candidateParentId;
    const visited = new Set<string>([childId]);
    while (cursor) {
      if (visited.has(cursor)) return true;
      visited.add(cursor);
      cursor = parentById.get(cursor);
    }
    return false;
  };

  for (const node of nodes) {
    if (node.parentId && nodeMap.has(node.parentId) && node.parentId !== node.id) {
      if (!wouldCreateCycle(node.id, node.parentId)) {
        parentById.set(node.id, node.parentId);
      }
    }
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.from) || !nodeMap.has(edge.to) || edge.from === edge.to) continue;
    if (parentById.has(edge.to)) continue;
    if (!wouldCreateCycle(edge.to, edge.from)) {
      parentById.set(edge.to, edge.from);
    }
  }

  const childrenById = new Map<string, string[]>();
  for (const id of nodeMap.keys()) childrenById.set(id, []);
  for (const [childId, parentId] of parentById) {
    childrenById.get(parentId)?.push(childId);
  }

  const roots = nodes.filter((node) => !parentById.has(node.id)).map((node) => node.id);
  if (roots.length === 0 && nodes[0]) {
    roots.push(nodes[0].id);
  }

  return { nodeMap, parentById, childrenById, roots };
}

export function layoutDualSidedMindMap(
  nodes: readonly MindMapNode[],
  edges: readonly MindMapEdge[],
): MindMapTreeLayout {
  if (nodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      rootId: null,
      parentById: {},
      bounds: { minX: 0, minY: 0, maxX: 300, maxY: 200, width: 300, height: 200 },
    };
  }

  const { nodeMap, parentById, childrenById, roots } = buildTree(nodes, edges);
  const rootId = roots[0]!;
  const metricsById = new Map<string, CardMetrics>();
  const depthById = new Map<string, number>();

  const assignDepths = (id: string, depth: number, seen: Set<string>) => {
    if (seen.has(id)) return;
    seen.add(id);
    depthById.set(id, depth);
    const node = nodeMap.get(id);
    if (node) metricsById.set(id, measureCard(node.label, depth));
    for (const childId of childrenById.get(id) ?? []) {
      assignDepths(childId, depth + 1, seen);
    }
  };

  const seenDepth = new Set<string>();
  roots.forEach((rId) => assignDepths(rId, 0, seenDepth));
  for (const node of nodes) {
    if (!seenDepth.has(node.id)) {
      assignDepths(node.id, 0, seenDepth);
    }
  }

  const subtreeHeightById = new Map<string, number>();
  const computeSubtreeHeight = (id: string, seen: Set<string>): number => {
    if (seen.has(id)) return metricsById.get(id)?.height ?? 40;
    seen.add(id);
    const cardHeight = metricsById.get(id)?.height ?? 40;
    const kids = childrenById.get(id) ?? [];
    if (kids.length === 0) {
      subtreeHeightById.set(id, cardHeight);
      return cardHeight;
    }
    const kidsTotal =
      kids.reduce((sum, childId) => sum + computeSubtreeHeight(childId, seen), 0) +
      (kids.length - 1) * VERTICAL_GAP;
    const height = Math.max(cardHeight, kidsTotal);
    subtreeHeightById.set(id, height);
    return height;
  };

  const seenHeight = new Set<string>();
  for (const rId of roots) computeSubtreeHeight(rId, seenHeight);

  const sideById = new Map<string, MindMapSide>();
  const placedNodes: PositionedTreeNode[] = [];

  const layoutSubtree = (rootNodeId: string, rootCenterY: number) => {
    const rootMetrics = metricsById.get(rootNodeId)!;
    const rootNode = nodeMap.get(rootNodeId)!;
    sideById.set(rootNodeId, 'center');

    const rootLeft = -rootMetrics.width / 2;
    const rootTop = rootCenterY - rootMetrics.height / 2;
    placedNodes.push({
      id: rootNodeId,
      label: rootNode.label,
      ...(rootNode.note ? { note: rootNode.note } : {}),
      depth: 0,
      side: 'center',
      x: 0,
      y: rootCenterY,
      left: rootLeft,
      top: rootTop,
      width: rootMetrics.width,
      height: rootMetrics.height,
      maxLines: rootMetrics.maxLines,
    });

    const level1 = childrenById.get(rootNodeId) ?? [];
    const rightBranches: string[] = [];
    const leftBranches: string[] = [];
    let rightHeight = 0;
    let leftHeight = 0;

    // Balance level-1 subtrees across right and left sides while keeping the first branch on the right.
    level1.forEach((branchId, index) => {
      const h = (subtreeHeightById.get(branchId) ?? 40) + VERTICAL_GAP;
      if (index === 0 || rightHeight <= leftHeight) {
        rightBranches.push(branchId);
        rightHeight += h;
      } else {
        leftBranches.push(branchId);
        leftHeight += h;
      }
    });

    const maxWidthBySideDepth = new Map<string, number>();
    const collectMaxWidths = (id: string, side: 'left' | 'right', depth: number) => {
      const key = `${side}:${depth}`;
      const w = metricsById.get(id)?.width ?? 140;
      maxWidthBySideDepth.set(key, Math.max(maxWidthBySideDepth.get(key) ?? 0, w));
      for (const childId of childrenById.get(id) ?? []) {
        collectMaxWidths(childId, side, depth + 1);
      }
    };
    rightBranches.forEach((id) => collectMaxWidths(id, 'right', 1));
    leftBranches.forEach((id) => collectMaxWidths(id, 'left', 1));

    const innerEdgeBySideDepth = new Map<string, number>();
    const maxDepthForSide = (side: 'left' | 'right'): number => {
      let maxD = 0;
      for (const key of maxWidthBySideDepth.keys()) {
        if (key.startsWith(`${side}:`)) {
          maxD = Math.max(maxD, Number(key.split(':')[1] ?? 0));
        }
      }
      return maxD;
    };

    const rightMaxD = maxDepthForSide('right');
    let rightCursor = rootMetrics.width / 2 + HORIZONTAL_GAP;
    for (let d = 1; d <= rightMaxD; d += 1) {
      innerEdgeBySideDepth.set(`right:${d}`, rightCursor);
      const colW = maxWidthBySideDepth.get(`right:${d}`) ?? 150;
      rightCursor += colW + HORIZONTAL_GAP;
    }

    const leftMaxD = maxDepthForSide('left');
    let leftCursor = -rootMetrics.width / 2 - HORIZONTAL_GAP;
    for (let d = 1; d <= leftMaxD; d += 1) {
      innerEdgeBySideDepth.set(`left:${d}`, leftCursor);
      const colW = maxWidthBySideDepth.get(`left:${d}`) ?? 150;
      leftCursor -= colW + HORIZONTAL_GAP;
    }

    const placeBranchList = (branchIds: string[], side: 'left' | 'right') => {
      if (branchIds.length === 0) return;
      const totalH =
        branchIds.reduce((sum, id) => sum + (subtreeHeightById.get(id) ?? 40), 0) +
        (branchIds.length - 1) * VERTICAL_GAP;
      let cursorY = rootCenterY - totalH / 2;

      const placeNode = (id: string, depth: number, topY: number) => {
        const subH = subtreeHeightById.get(id) ?? 40;
        const m = metricsById.get(id)!;
        const node = nodeMap.get(id)!;
        const centerY = topY + subH / 2;
        const innerX = innerEdgeBySideDepth.get(`${side}:${depth}`) ?? (side === 'right' ? 160 : -160);
        const left = side === 'right' ? innerX : innerX - m.width;
        const x = left + m.width / 2;
        const top = centerY - m.height / 2;

        sideById.set(id, side);
        const parentId = parentById.get(id);
        placedNodes.push({
          id,
          label: node.label,
          ...(node.note ? { note: node.note } : {}),
          ...(parentId ? { parentId } : {}),
          depth,
          side,
          x,
          y: centerY,
          left,
          top,
          width: m.width,
          height: m.height,
          maxLines: m.maxLines,
        });

        const kids = childrenById.get(id) ?? [];
        if (kids.length === 0) return;
        const kidsTotalH =
          kids.reduce((sum, cId) => sum + (subtreeHeightById.get(cId) ?? 40), 0) +
          (kids.length - 1) * VERTICAL_GAP;
        let childY = centerY - kidsTotalH / 2;
        for (const childId of kids) {
          const childSubH = subtreeHeightById.get(childId) ?? 40;
          placeNode(childId, depth + 1, childY);
          childY += childSubH + VERTICAL_GAP;
        }
      };

      for (const branchId of branchIds) {
        const subH = subtreeHeightById.get(branchId) ?? 40;
        placeNode(branchId, 1, cursorY);
        cursorY += subH + VERTICAL_GAP;
      }
    };

    placeBranchList(rightBranches, 'right');
    placeBranchList(leftBranches, 'left');
  };

  // Compute total height of each root tree (including its branches) so extra roots stack without overlap.
  const getTreeTotalSpan = (rId: string): number => {
    const rootH = metricsById.get(rId)?.height ?? 48;
    const level1 = childrenById.get(rId) ?? [];
    if (level1.length === 0) return rootH;
    const rightIds: string[] = [];
    const leftIds: string[] = [];
    let rh = 0;
    let lh = 0;
    level1.forEach((bId, idx) => {
      const h = (subtreeHeightById.get(bId) ?? 40) + VERTICAL_GAP;
      if (idx === 0 || rh <= lh) {
        rightIds.push(bId);
        rh += h;
      } else {
        leftIds.push(bId);
        lh += h;
      }
    });
    const spanOf = (ids: string[]) =>
      ids.length === 0
        ? 0
        : ids.reduce((s, id) => s + (subtreeHeightById.get(id) ?? 40), 0) + (ids.length - 1) * VERTICAL_GAP;
    return Math.max(rootH, spanOf(rightIds), spanOf(leftIds));
  };

  let nextRootTop = 0;
  roots.forEach((rId, index) => {
    const span = getTreeTotalSpan(rId);
    const centerY = index === 0 ? 0 : nextRootTop + span / 2;
    layoutSubtree(rId, centerY);
    nextRootTop = index === 0 ? span / 2 + TREE_VERTICAL_GAP : nextRootTop + span + TREE_VERTICAL_GAP;
  });

  const placedById = new Map(placedNodes.map((n) => [n.id, n]));
  const positionedEdges: PositionedTreeEdge[] = [];
  const edgeKeys = new Set<string>();

  const pushEdge = (id: string, fromId: string, toId: string) => {
    const key = `${fromId}->${toId}`;
    if (edgeKeys.has(key)) return;
    const from = placedById.get(fromId);
    const to = placedById.get(toId);
    if (!from || !to) return;
    edgeKeys.add(key);

    const side: 'left' | 'right' =
      to.side === 'left' || (to.side === 'center' && to.x < from.x) ? 'left' : 'right';
    const fromX = side === 'right' ? from.left + from.width : from.left;
    const toX = side === 'right' ? to.left : to.left + to.width;
    positionedEdges.push({
      id,
      from: fromId,
      to: toId,
      fromX,
      fromY: from.y,
      toX,
      toY: to.y,
      side,
    });
  };

  for (const edge of edges) {
    pushEdge(edge.id, edge.from, edge.to);
  }
  for (const [childId, parentId] of parentById) {
    pushEdge(`tree-${parentId}-${childId}`, parentId, childId);
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of placedNodes) {
    minX = Math.min(minX, node.left);
    minY = Math.min(minY, node.top);
    maxX = Math.max(maxX, node.left + node.width);
    maxY = Math.max(maxY, node.top + node.height);
  }

  const padding = 24;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const parentRecord: Record<string, string> = {};
  for (const [childId, pId] of parentById) {
    parentRecord[childId] = pId;
  }

  return {
    nodes: placedNodes,
    edges: positionedEdges,
    rootId,
    parentById: parentRecord,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}

export function getSelectedPathNodeIds(
  selectedNodeId: string | null | undefined,
  parentById: Record<string, string>,
): Set<string> {
  const path = new Set<string>();
  let cursor = selectedNodeId ?? undefined;
  const guard = new Set<string>();
  while (cursor && !guard.has(cursor)) {
    guard.add(cursor);
    path.add(cursor);
    cursor = parentById[cursor];
  }
  return path;
}
