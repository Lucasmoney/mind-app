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

export interface CustomKnowledgeBranch {
  id: string;
  label: string;
  description: string;
  nodes: KnowledgeNode[];
  isCustom: true;
  createdAt: ISODate;
}

export const KNOWLEDGE_DISCLAIMER =
  'Os níveis representam progresso dentro do MIND. Não são certificações profissionais.';

export const KNOWLEDGE_TREE: KnowledgeBranch[] = [
  {
    id: 'philosophy',
    label: 'Filosofia',
    description: 'Perguntas que não se resolvem com uma pesquisa rápida.',
    nodes: [
      { id: 'philosophy-ancient', title: 'Filosofia antiga', summary: 'Dos pré-socráticos a Aristóteles e às escolas helenísticas.' },
      { id: 'philosophy-medieval', title: 'Filosofia medieval', summary: 'Razão, fé, escolástica e universais.' },
      { id: 'philosophy-modern', title: 'Filosofia moderna', summary: 'Racionalismo, empirismo e crítica da razão.' },
      { id: 'philosophy-contemporary', title: 'Filosofia contemporânea', summary: 'Linguagem, fenomenologia e pensamento crítico.' },
      { id: 'philosophy-ethics', title: 'Ética', summary: 'Como decidir o que é certo quando não há resposta fácil.' },
      { id: 'philosophy-existentialism', title: 'Existencialismo', summary: 'Liberdade, responsabilidade e o absurdo.' },
      { id: 'philosophy-nietzsche', title: 'Nietzsche', summary: 'Crítica dos valores, vontade de potência e criação de sentido.' },
      { id: 'philosophy-stoicism', title: 'Estoicismo', summary: 'O que está sob nosso controle e o que não está.' },
      { id: 'philosophy-metaphysics', title: 'Metafísica', summary: 'Ser, causalidade, tempo e estrutura da realidade.' },
    ],
  },
  {
    id: 'science',
    label: 'Ciência',
    description: 'Como descobrimos o que é verdade sobre o mundo.',
    nodes: [
      { id: 'science-physics', title: 'Física', summary: 'Matéria, energia, espaço e tempo.' },
      { id: 'science-astronomy', title: 'Astronomia', summary: 'Escala do universo e nosso lugar nele.' },
      { id: 'science-biology', title: 'Biologia', summary: 'Vida, evolução e sistemas complexos.' },
      { id: 'science-chemistry', title: 'Química', summary: 'Transformações da matéria, ligações e reações.' },
      { id: 'science-neuroscience', title: 'Neurociência', summary: 'Como o sistema nervoso processa e aprende.' },
      { id: 'science-mathematics', title: 'Matemática', summary: 'Estrutura, prova, probabilidade e modelagem.' },
    ],
  },
  {
    id: 'psychology',
    label: 'Psicologia',
    description: 'Como pensamos, sentimos e nos relacionamos.',
    nodes: [
      { id: 'psychology-cognition', title: 'Psicologia cognitiva', summary: 'Atenção, memória, viéses e tomada de decisão.' },
      { id: 'psychology-behavior', title: 'Comportamento humano', summary: 'Hábitos, reforço e mudança prática de conduta.' },
      { id: 'psychology-social', title: 'Psicologia social', summary: 'Grupos, normas, contexto e influência.' },
      { id: 'psychology-personality', title: 'Personalidade', summary: 'Traços estáveis, temperamento e autoconhecimento.' },
      { id: 'psychology-learning', title: 'Aprendizagem', summary: 'Retenção ativa, transferência e metacognição.' },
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
      { id: 'history-civilizations', title: 'Civilizações', summary: 'Instituições, rotas comerciais e ascensão e queda.' },
    ],
  },
  {
    id: 'technology',
    label: 'Tecnologia',
    description: 'Como as ferramentas que usamos realmente funcionam.',
    nodes: [
      { id: 'tech-programming', title: 'Programação', summary: 'Computação como forma de expressão.' },
      { id: 'tech-ai', title: 'Inteligência artificial', summary: 'O que os modelos fazem e o que não fazem.' },
      { id: 'tech-architecture', title: 'Arquitetura de sistemas', summary: 'Escala, confiabilidade, estado e trade-offs.' },
      { id: 'tech-design', title: 'Design de produto', summary: 'Interfaces que respeitam a atenção.' },
      { id: 'tech-security', title: 'Segurança e privacidade', summary: 'Quem tem acesso aos seus dados.' },
    ],
  },
  {
    id: 'communication',
    label: 'Comunicação',
    description: 'Falar, ouvir e escrever com clareza.',
    nodes: [
      { id: 'comm-speaking', title: 'Oratória', summary: 'Estrutura, presença e clareza.' },
      { id: 'comm-writing', title: 'Escrita clara', summary: 'Ideias que sobrevivem à releitura.' },
      { id: 'comm-listening', title: 'Escuta ativa', summary: 'Entender antes de responder.' },
      { id: 'comm-rhetoric', title: 'Retórica', summary: 'Argumentação, ethos, pathos e logos.' },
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
      { id: 'creative-synthesis', title: 'Síntese de ideias', summary: 'Combinar referências distantes em algo novo.' },
    ],
  },
  {
    id: 'finance',
    label: 'Finanças',
    description: 'Decisões com dinheiro e tempo.',
    nodes: [
      { id: 'finance-personal', title: 'Finanças pessoais', summary: 'Orçamento, reserva e dívida.' },
      { id: 'finance-investing', title: 'Investimentos', summary: 'Risco, retorno e paciência.' },
      { id: 'finance-economics', title: 'Economia', summary: 'Incentivos, ciclos, juros e produtividade.' },
      { id: 'finance-business', title: 'Negócios e margem', summary: 'Receita, custo, margem e valor entregue.' },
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
      { id: 'lit-essays', title: 'Ensaios', summary: 'Exploração livre e precisa de uma ideia.' },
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
      { id: 'health-mental', title: 'Saúde mental', summary: 'Regulação emocional, descanso e limites.' },
    ],
  },
  {
    id: 'culture',
    label: 'Cultura',
    description: 'Linguagem, geopolítica e o mundo humano.',
    nodes: [
      { id: 'culture-geopolitics', title: 'Geopolítica', summary: 'Interesses, poder e espaço.' },
      { id: 'culture-documentary', title: 'Documentário', summary: 'Observar antes de concluir.' },
      { id: 'culture-aesthetics', title: 'Arte e estética', summary: 'Forma, símbolo e percepção cultural.' },
      { id: 'culture-society', title: 'Sociedade', summary: 'Instituições, costumes e transformações coletivas.' },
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
  return computeAllKnowledgeLevels(evidence, [], now);
}

export function computeAllKnowledgeLevels(
  evidence: readonly LearningEvidence[],
  customBranches: readonly KnowledgeBranch[],
  now: ISODate,
): KnowledgeLevel[] {
  const seen = new Set<string>();
  const branches: KnowledgeBranch[] = [];
  for (const branch of [...KNOWLEDGE_TREE, ...customBranches]) {
    if (seen.has(branch.id)) continue;
    seen.add(branch.id);
    branches.push(branch);
  }
  return branches.map((branch) => {
    const points = evidencePoints(evidence.filter((item) => item.categoryId === branch.id));
    return {
      categoryId: branch.id,
      level: levelForPoints(points),
      evidencePoints: points,
      updatedAt: now,
    };
  });
}
