import { describe, expect, it } from 'vitest';
import { layoutMindMap } from '../src/index';
import type { MindMapEdge, MindMapNode } from '../src/index';

const nodes: MindMapNode[] = [
  { id: 'root', label: 'Como pensamos' },
  { id: 'a', label: 'Neuroplasticidade', parentId: 'root' },
  { id: 'b', label: 'Repetição espaçada', parentId: 'root' },
  { id: 'a1', label: 'Aprendizado', parentId: 'a' },
  { id: 'a2', label: 'Prática', parentId: 'a' },
  { id: 'b1', label: 'Intervalos', parentId: 'b' },
];
const edges: MindMapEdge[] = [
  { id: 'e1', from: 'root', to: 'a' },
  { id: 'e2', from: 'root', to: 'b' },
  { id: 'e3', from: 'a', to: 'a1' },
  { id: 'e4', from: 'a', to: 'a2' },
  { id: 'e5', from: 'b', to: 'b1' },
];

describe('mind map layout', () => {
  it('positions every node, with the root at the centre', () => {
    const result = layoutMindMap(nodes, edges, { width: 320, height: 320, ringGap: 80 });
    expect(result).toHaveLength(nodes.length);
    const root = result.find((node) => node.id === 'root');
    expect(root).toMatchObject({ x: 160, y: 160, depth: 0 });
    expect(new Set(result.map((node) => node.id)).size).toBe(nodes.length);
  });

  it('puts depth-1 children on the first ring', () => {
    const result = layoutMindMap(nodes, edges, { width: 320, height: 320, ringGap: 80 });
    for (const id of ['a', 'b']) {
      const node = result.find((n) => n.id === id);
      const distance = Math.hypot((node?.x ?? 0) - 160, (node?.y ?? 0) - 160);
      expect(distance).toBeCloseTo(80, 5);
    }
  });

  it('is deterministic', () => {
    const a = layoutMindMap(nodes, edges, { width: 320, height: 320 });
    const b = layoutMindMap(nodes, edges, { width: 320, height: 320 });
    expect(a).toEqual(b);
  });

  it('still places disconnected nodes', () => {
    const result = layoutMindMap(
      [...nodes, { id: 'orphan', label: 'Órfão' }],
      edges,
      { width: 320, height: 320 },
    );
    expect(result.find((node) => node.id === 'orphan')).toBeDefined();
  });

  it('handles an empty map', () => {
    expect(layoutMindMap([], [], { width: 300, height: 300 })).toEqual([]);
  });
});
