export interface AchievementStats {
  watched: number;
  notes: number;
  summaries: number;
  mindmaps: number;
  quizzes: number;
  applied: number;
  level: number;
  saved: number;
  categoriesExplored: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  earned: (stats: AchievementStats) => boolean;
}

/** Quiet achievements. No streak, no loss, no confetti. */
export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'first-video', title: 'Primeiro passo', description: 'Assistiu a um conteúdo.', earned: (s) => s.watched >= 1 },
  { id: 'curious', title: 'Curioso', description: 'Assistiu a cinco conteúdos.', earned: (s) => s.watched >= 5 },
  { id: 'first-note', title: 'Com suas palavras', description: 'Criou a primeira anotação.', earned: (s) => s.notes >= 1 },
  { id: 'writer', title: 'Escritor de ideias', description: 'Criou dez anotações.', earned: (s) => s.notes >= 10 },
  { id: 'cartographer', title: 'Cartógrafo', description: 'Criou um mapa mental.', earned: (s) => s.mindmaps >= 1 },
  { id: 'quiz', title: 'Verificou o que sabe', description: 'Completou um quiz.', earned: (s) => s.quizzes >= 1 },
  { id: 'practitioner', title: 'Praticante', description: 'Aplicou um conhecimento.', earned: (s) => s.applied >= 1 },
  { id: 'level-5', title: 'Nível 05', description: 'Chegou ao nível 5.', earned: (s) => s.level >= 5 },
  { id: 'collector', title: 'Colecionador', description: 'Salvou cinco conteúdos.', earned: (s) => s.saved >= 5 },
  { id: 'explorer', title: 'Explorador', description: 'Passou por três áreas diferentes.', earned: (s) => s.categoriesExplored >= 3 },
];
