import type { ISODate, KnowledgeLevel } from './types';

/**
 * The knowledge tree measures evidence of learning, never watch time.
 * A person can watch ten videos and stay at level 1; they can watch one and
 * move up by explaining it, using it and building something with it.
 */

export interface KnowledgeNode {
  id: string;
  title: string;
  summary: string;
}

export interface KnowledgeBranch {
  id: string;
  label: string;
  description: string;
  nodes: KnowledgeNode[];
}

export const KNOWLEDGE_DISCLAIMER =
  'Os níveis representam progresso dentro do MIND. Não são certificações profissionais.';

export const KNOWLEDGE_TREE: KnowledgeBranch[] = [
  {
    id: 'philosophy',
    label: 'Filosofia',
    description: 'Perguntas que não se resolvem com uma pesquisa rápida.',
    nodes: [
      { id: 'philosophy-intro', title: 'Introdução à filosofia', summary: 'O que é um argumento, uma premissa e uma conclusão.' },
      { id: 'philosophy-ethics', title: 'Ética', summary: 'Como decidir o que é certo quando não há resposta fácil.' },
      { id: 'philosophy-existentialism', title: 'Existencialismo', summary: 'Liberdade, responsabilidade e o absurdo.' },
      { id: 'philosophy-epistemology', title: 'Epistemologia', summary: 'O que significa saber algo de verdade.' },
      { id: 'philosophy-stoicism', title: 'Estoicismo', summary: 'O que está sob nosso controle e o que não está.' },
    ],
  },
  {
    id: 'science',
    label: 'Ciência',
    description: 'Como descobrimos o que é verdade sobre o mundo.',
    nodes: [
      { id: 'science-method', title: 'Método científico', summary: 'Hipótese, evidência, replicação e erro.' },
      { id: 'science-physics', title: 'Física', summary: 'Matéria, energia, espaço e tempo.' },
      { id: 'science-astronomy', title: 'Astronomia', summary: 'Escala do universo e nosso lugar nele.' },
      { id: 'science-biology', title: 'Biologia', summary: 'Vida, evolução e sistemas complexos.' },
      { id: 'science-statistics', title: 'Estatística e incerteza', summary: 'Correlação não é causalidade.' },
    ],
  },
  {
    id: 'psychology',
    label: 'Psicologia',
    description: 'Como pensamos, sentimos e nos relacionamos.',
    nodes: [
      { id: 'psychology-intro', title: 'Introdução à psicologia', summary: 'Comportamento, cognição e evidência.' },
      { id: 'psychology-cognition', title: 'Cognição', summary: 'Atenção, memória e tomada de decisão.' },
      { id: 'psychology-social', title: 'Psicologia social', summary: 'Grupos, normas e influência.' },
      { id: 'psychology-emotions', title: 'Emoções', summary: 'O que são e como regular sem negar.' },
      { id: 'psychology-neuroscience', title: 'Neurociência', summary: 'Como o cérebro sustenta o comportamento.' },
    ],
  },
  {
    id: 'history',
    label: 'História',
    description: 'Contexto para entender o presente.',
    nodes: [
      { id: 'history-ancient', title: 'Antiguidade', summary: 'Primeiras cidades, impérios e escrita.' },
      { id: 'history-medieval', title: 'Idade Média', summary: 'Entre invenções, fé e poder.' },
      { id: 'history-modern', title: 'Modernidade', summary: 'Ciência, colonialismo e revoluções.' },
      { id: 'history-contemporary', title: 'História contemporânea', summary: 'Guerras, direitos e globalização.' },
    ],
  },
  {
    id: 'technology',
    label: 'Tecnologia',
    description: 'Como as ferramentas que usamos realmente funcionam.',
    nodes: [
      { id: 'tech-programming', title: 'Programação', summary: 'Computação como forma de expressão.' },
      { id: 'tech-ai', title: 'Inteligência artificial', summary: 'O que os modelos fazem e o que não fazem.' },
      { id: 'tech-design', title: 'Design de produto', summary: 'Interfaces que respeitam a atenção.' },
      { id: 'tech-video', title: 'Vídeo e animação', summary: 'Imagem, ritmo e som.' },
      { id: 'tech-security', title: 'Segurança e privacidade', summary: 'Quem tem acesso aos seus dados.' },
    ],
  },
  {
    id: 'communication',
    label: 'Comunicação',
    description: 'Falar, ouvir e escrever com clareza.',
    nodes: [
      { id: 'comm-speaking', title: 'Oratória', summary: 'Estrutura, presença e clareza.' },
      { id: 'comm-writing', title: 'Escrita', summary: 'Ideias que sobrevivem à releitura.' },
      { id: 'comm-listening', title: 'Escuta ativa', summary: 'Entender antes de responder.' },
      { id: 'comm-negotiation', title: 'Negociação', summary: 'Interesses por trás das posições.' },
    ],
  },
  {
    id: 'creativity',
    label: 'Criatividade',
    description: 'Gerar, selecionar e terminar ideias.',
    nodes: [
      { id: 'creative-process', title: 'Processo criativo', summary: 'Repertório, restrição e iteração.' },
      { id: 'creative-storytelling', title: 'Narrativa', summary: 'Tensão, estrutura e transformação.' },
      { id: 'creative-visual', title: 'Linguagem visual', summary: 'Composição, tipo e cor.' },
    ],
  },
  {
    id: 'finance',
    label: 'Finanças',
    description: 'Decisões com dinheiro e tempo.',
    nodes: [
      { id: 'finance-personal', title: 'Finanças pessoais', summary: 'Orçamento, reserva e dívida.' },
      { id: 'finance-investing', title: 'Investimentos', summary: 'Risco, retorno e paciência.' },
      { id: 'finance-business', title: 'Negócios', summary: 'Receita, margem e valor entregue.' },
    ],
  },
  {
    id: 'literature',
    label: 'Literatura',
    description: 'Ler devagar e escrever melhor.',
    nodes: [
      { id: 'lit-classics', title: 'Clássicos', summary: 'Livros que continuam atuais.' },
      { id: 'lit-analysis', title: 'Análise literária', summary: 'Forma, voz e contexto.' },
      { id: 'lit-poetry', title: 'Poesia', summary: 'Densidade em poucas palavras.' },
    ],
  },
  {
    id: 'health',
    label: 'Saúde',
    description: 'Corpo e mente como base, não como estética.',
    nodes: [
      { id: 'health-sleep', title: 'Sono', summary: 'A base silenciosa da atenção.' },
      { id: 'health-training', title: 'Treinamento', summary: 'Força, mobilidade e recuperação.' },
      { id: 'health-nutrition', title: 'Nutrição', summary: 'Evidência em vez de moda.' },
    ],
  },
  {
    id: 'culture',
    label: 'Cultura',
    description: 'Linguagem, geopolítica e o mundo humano.',
    nodes: [
      { id: 'culture-geopolitics', title: 'Geopolítica', summary: 'Interesses, poder e espaço.' },
      { id: 'culture-documentary', title: 'Documentário', summary: 'Observar antes de concluir.' },
      { id: 'culture-mysteries', title: 'Mistérios e enigmas', summary: 'Curiosidade com ceticismo.' },
    ],
  },
];

export function branchById(categoryId: string): KnowledgeBranch | undefined {
  return KNOWLEDGE_TREE.find((branch) => branch.id === categoryId);
}

/* -------------------------------------------------------------------------- */
/* Evidence                                                                   */
/* -------------------------------------------------------------------------- */

export type LearningEvidenceKind = 'quiz' | 'note' | 'explanation' | 'concept' | 'project' | 'application';

export interface LearningEvidence {
  id: string;
  categoryId: string;
  kind: LearningEvidenceKind;
  /** The object that produced the evidence (video, note, project...). */
  sourceId: string;
  createdAt: ISODate;
}

export const EVIDENCE_POINTS: Record<LearningEvidenceKind, number> = {
  quiz: 3,
  note: 2,
  explanation: 4,
  concept: 2,
  project: 5,
  application: 5,
};

/** Minimum evidence points for each level, index 0 = level 1. */
export const KNOWLEDGE_THRESHOLDS = [0, 8, 20, 40, 70, 110, 160] as const;

export const KNOWLEDGE_LEVEL_LABELS = [
  'Iniciante',
  'Explorador',
  'Praticante',
  'Avançado',
  'Especialista',
  'Mestre',
  'Guardião',
] as const;

/**
 * Count each (kind, source) once. Re-answering the same quiz or rewriting the
 * same note cannot farm levels.
 */
export function evidencePoints(evidence: readonly LearningEvidence[]): number {
  const seen = new Set<string>();
  let points = 0;
  for (const item of evidence) {
    const key = `${item.kind}:${item.sourceId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    points += EVIDENCE_POINTS[item.kind];
  }
  return points;
}

export function levelForPoints(points: number): number {
  let level = 1;
  for (let index = 0; index < KNOWLEDGE_THRESHOLDS.length; index += 1) {
    if (points >= KNOWLEDGE_THRESHOLDS[index]!) level = index + 1;
  }
  return level;
}

export function levelLabel(level: number): string {
  const index = Math.min(KNOWLEDGE_LEVEL_LABELS.length - 1, Math.max(0, level - 1));
  return KNOWLEDGE_LEVEL_LABELS[index] ?? 'Iniciante';
}

export function computeKnowledgeLevels(
  evidence: readonly LearningEvidence[],
  now: ISODate,
): KnowledgeLevel[] {
  return KNOWLEDGE_TREE.map((branch) => {
    const points = evidencePoints(evidence.filter((item) => item.categoryId === branch.id));
    return {
      categoryId: branch.id,
      level: levelForPoints(points),
      evidencePoints: points,
      updatedAt: now,
    };
  });
}
