import { describe, expect, it } from 'vitest';
import type { MindMapEdge, MindMapNode } from '@mind/core';
import { getSelectedPathNodeIds, layoutDualSidedMindMap } from '@/components/content/mindMapLayout';

function assertNoOverlaps(nodes: ReturnType<typeof layoutDualSidedMindMap>['nodes']) {
  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i]!;
    const aRight = a.left + a.width;
    const aBottom = a.top + a.height;
    for (let j = i + 1; j < nodes.length; j += 1) {
      const b = nodes[j]!;
      const bRight = b.left + b.width;
      const bBottom = b.top + b.height;
      const overlapX = a.left < bRight && aRight > b.left;
      const overlapY = a.top < bBottom && aBottom > b.top;
      expect(
        overlapX && overlapY,
        `Nodes "${a.id}" and "${b.id}" overlapped: A(${a.left},${a.top},${aRight},${aBottom}) vs B(${b.left},${b.top},${bRight},${bBottom})`,
      ).toBe(false);
    }
  }
}

describe('layoutDualSidedMindMap', () => {
  it('positions a 15-node 3-level tree symmetrically with zero bounding-box overlaps', () => {
    const nodes: MindMapNode[] = [
      { id: 'root', label: 'Arquitetura da Atenção e Aprendizado Ativo' },
      // Level 1 (4 pillars)
      { id: 'p1', label: 'Recuperação Ativa', parentId: 'root', note: 'Testar memória antes de reler.' },
      { id: 'p2', label: 'Repetição Espaçada', parentId: 'root' },
      { id: 'p3', label: 'Blocos de Foco Profundo', parentId: 'root' },
      { id: 'p4', label: 'Aplicação Prática Diária', parentId: 'root' },
      // Level 2 (10 leaves -> total 15 nodes)
      { id: 'l1', label: 'Explicar em voz alta sem consultar', parentId: 'p1' },
      { id: 'l2', label: 'Flashcards de pergunta aberta', parentId: 'p1' },
      { id: 'l3', label: 'Mapas conceituais do zero', parentId: 'p1' },
      { id: 'l4', label: 'Revisão em 1, 3, 7 e 21 dias', parentId: 'p2' },
      { id: 'l5', label: 'Priorizar o que gera dúvida', parentId: 'p2' },
      { id: 'l6', label: 'Sessões de 25 a 45 minutos sem celular', parentId: 'p3' },
      { id: 'l7', label: 'Ambiente silencioso e meta única', parentId: 'p3' },
      { id: 'l8', label: 'Pausa curta entre blocos', parentId: 'p3' },
      { id: 'l9', label: 'Criar uma micro-missão hoje', parentId: 'p4' },
      { id: 'l10', label: 'Registrar síntese de 3 linhas', parentId: 'p4' },
    ];
    const edges: MindMapEdge[] = nodes
      .filter((n) => n.parentId)
      .map((n) => ({ id: `e-${n.parentId}-${n.id}`, from: n.parentId!, to: n.id }));

    const layout = layoutDualSidedMindMap(nodes, edges);

    expect(layout.nodes).toHaveLength(15);
    expect(layout.edges).toHaveLength(14);
    expect(layout.rootId).toBe('root');

    const leftBranches = layout.nodes.filter((n) => n.depth === 1 && n.side === 'left');
    const rightBranches = layout.nodes.filter((n) => n.depth === 1 && n.side === 'right');
    expect(leftBranches.length).toBeGreaterThanOrEqual(1);
    expect(rightBranches.length).toBeGreaterThanOrEqual(1);
    expect(leftBranches.length + rightBranches.length).toBe(4);

    assertNoOverlaps(layout.nodes);

    const p1Node = layout.nodes.find((n) => n.id === 'p1');
    expect(p1Node?.note).toBe('Testar memória antes de reler.');

    const path = getSelectedPathNodeIds('l7', layout.parentById);
    expect([...path]).toEqual(['l7', 'p3', 'root']);
  });

  it('handles dense 22-node trees built purely from edges without overlaps', () => {
    const nodes: MindMapNode[] = [{ id: 'n0', label: 'Tema Central' }];
    const edges: MindMapEdge[] = [];
    let counter = 1;
    for (let b = 1; b <= 6; b += 1) {
      const branchId = `b${b}`;
      nodes.push({ id: branchId, label: `Ramo estratégico número ${b} com título longo` });
      edges.push({ id: `e0-${branchId}`, from: 'n0', to: branchId });
      const leaves = b <= 3 ? 3 : 2;
      for (let l = 0; l < leaves; l += 1) {
        const leafId = `leaf-${counter++}`;
        nodes.push({ id: leafId, label: `Detalhe prático ${counter} conectado ao ramo ${b}` });
        edges.push({ id: `e-${branchId}-${leafId}`, from: branchId, to: leafId });
      }
    }

    expect(nodes).toHaveLength(22);
    const layout = layoutDualSidedMindMap(nodes, edges);
    expect(layout.nodes).toHaveLength(22);
    assertNoOverlaps(layout.nodes);
  });
});
