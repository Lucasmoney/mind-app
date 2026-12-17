/**
 * MIND category → Portuguese search phrase for the official YouTube Data API.
 * Mirrors the server-side map in services/api/src/providers/youtube.ts so the
 * app can ask for a category search explicitly. Kept as data, not logic.
 */
export const CATEGORY_SEARCH_TERMS: Record<string, string> = {
  philosophy: 'filosofia aula documentário',
  psychology: 'psicologia comportamento humano',
  science: 'ciência divulgação científica',
  astronomy: 'astronomia universo documentário',
  history: 'história documentário',
  technology: 'tecnologia engenharia software',
  ai: 'inteligência artificial explicação',
  programming: 'programação tutorial',
  finance: 'educação financeira economia',
  economics: 'economia explicada',
  communication: 'comunicação retórica oratória',
  speaking: 'oratória falar em público',
  creativity: 'criatividade processo criativo',
  design: 'design princípios',
  'video-editing': 'edição de vídeo tutorial',
  animation: 'animação princípios',
  literature: 'literatura análise livros clássicos',
  culture: 'cultura sociedade documentário',
  geopolitics: 'geopolítica análise',
  documentaries: 'documentário completo',
  nature: 'natureza documentário',
  exploration: 'exploração documentário',
  mysteries: 'mistérios história',
  enigma: 'enigmas ciência',
  'personal-development': 'desenvolvimento pessoal hábitos',
  health: 'saúde sono exercício ciência',
  education: 'aprendizado método estudo',
  business: 'negócios empreendedorismo',
};

export function categorySearchTerm(categoryId: string): string {
  return CATEGORY_SEARCH_TERMS[categoryId] ?? categoryId;
}
