import type { SummaryContent, SummaryMode } from './types';
import type {
  ApplyTodayPlan,
  ChatAnswer,
  CompareResult,
  MindMapDraft,
  MindMapDraftNode,
  QuizDraft,
  Transcript,
  TranscriptSegment,
} from './ai-contracts';
import { formatTimestamp } from './ai-contracts';

/**
 * Local, deterministic fallback.
 *
 * This is NOT a language model. It extracts and reorganizes what is already in
 * the transcript. Every surface that uses it must say "modo local (extrativo)"
 * so nobody mistakes it for generative AI. It exists so the app remains honest
 * and usable before an AI provider is configured.
 */

const STOPWORDS = new Set([
  'a','o','as','os','um','uma','uns','umas','de','do','da','dos','das','em','no','na','nos','nas','por','para','com','sem',
  'que','se','e','ou','mas','como','quando','onde','porque','então','também','já','não','sim','é','são','foi','ser','estar',
  'está','isso','isto','aquilo','esse','essa','este','esta','ele','ela','eles','elas','você','nós','eu','me','te','nos',
  'ao','à','às','aos','pelo','pela','mais','menos','muito','pouco','sobre','entre','depois','antes','agora','aqui','ali',
  'the','and','of','to','in','is','it','that','this','you','we','they','for','on','with','as','at','be','are','was',
]);

function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '');
}

export function terms(text: string): string[] {
  return text
    .split(/\s+/)
    .map(normalizeWord)
    .filter((word) => word.length > 3 && !STOPWORDS.has(word));
}

function frequencies(segments: readonly TranscriptSegment[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const segment of segments) {
    for (const term of terms(segment.text)) map.set(term, (map.get(term) ?? 0) + 1);
  }
  return map;
}

function topTerms(segments: readonly TranscriptSegment[], limit: number): string[] {
  const freq = frequencies(segments);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([term]) => term);
}

function sentenceScore(text: string, freq: Map<string, number>): number {
  const words = terms(text);
  if (words.length === 0) return 0;
  const score = words.reduce((sum, word) => sum + (freq.get(word) ?? 0), 0);
  return score / Math.sqrt(words.length);
}

function rankedSegments(transcript: Transcript): TranscriptSegment[] {
  const freq = frequencies(transcript.segments);
  return [...transcript.segments].sort(
    (a, b) => sentenceScore(b.text, freq) - sentenceScore(a.text, freq),
  );
}

function truncate(text: string, max = 52): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function shortModeLimit(mode: SummaryMode): number {
  return mode === 'short' ? 3 : mode === 'beginner' ? 4 : mode === 'detailed' ? 6 : 8;
}

export function localSummary(transcript: Transcript, mode: SummaryMode): SummaryContent {
  const ranked = rankedSegments(transcript);
  const top = ranked.slice(0, shortModeLimit(mode));
  const central = top[0]?.text ?? transcript.segments[0]?.text ?? '';
  const overview = top
    .slice(0, 3)
    .map((segment) => segment.text)
    .join(' ');
  const concepts = topTerms(transcript.segments, 8);
  const argumentSegments = transcript.segments.filter((segment) =>
    /porque|portanto|assim|logo|então|consequência|resulta/i.test(segment.text),
  );
  const exampleSegments = transcript.segments.filter((segment) =>
    /por exemplo|imagine|como se|pense em/i.test(segment.text),
  );
  const last = transcript.segments[transcript.segments.length - 1];

  return {
    centralIdea: truncate(central, 140),
    overview: truncate(overview, 420),
    keyPoints: top.map((segment) => `[${formatTimestamp(segment.startSeconds)}] ${truncate(segment.text, 120)}`),
    concepts,
    arguments: argumentSegments.slice(0, 3).map((segment) => `[${formatTimestamp(segment.startSeconds)}] ${truncate(segment.text, 120)}`),
    examples: exampleSegments.slice(0, 3).map((segment) => `[${formatTimestamp(segment.startSeconds)}] ${truncate(segment.text, 120)}`),
    conclusion: last?.text ?? '',
    timestamps: top.slice(0, 5).map((segment) => ({
      seconds: segment.startSeconds,
      label: truncate(segment.text, 60),
    })),
  };
}

export function localMindMap(transcript: Transcript): MindMapDraft {
  const ranked = rankedSegments(transcript);
  const rootText = truncate(ranked[0]?.text ?? 'Conteúdo', 46);
  const concepts = topTerms(transcript.segments, 5);
  const nodes: MindMapDraftNode[] = [{ id: 'root', label: rootText }];
  concepts.forEach((concept, index) => {
    const id = `c-${index + 1}`;
    nodes.push({ id, label: concept, parentId: 'root' });
    const supporting = ranked.find((segment) => segment.text.toLowerCase().includes(concept));
    if (supporting) {
      nodes.push({
        id: `${id}-s`,
        label: `[${formatTimestamp(supporting.startSeconds)}] ${truncate(supporting.text, 34)}`,
        parentId: id,
      });
    }
  });
  return { title: 'Mapa local', nodes, edges: [] };
}

export function localQuiz(transcript: Transcript): QuizDraft {
  const ranked = rankedSegments(transcript);
  const concepts = topTerms(transcript.segments, 3);
  return {
    title: 'Revisão aberta (modo local)',
    questions: [
      {
        id: 'q-1',
        type: 'open',
        prompt: 'Qual é a ideia principal deste vídeo?',
        explanation: 'Compare com os conceitos mais recorrentes da transcrição.',
        expectedIdeas: concepts,
      },
      {
        id: 'q-2',
        type: 'open',
        prompt: `Explique "${concepts[0] ?? 'o tema'}" com suas palavras, sem consultar o vídeo.`,
        explanation: 'Explicar com as próprias palavras é recuperação ativa.',
        expectedIdeas: [concepts[0] ?? 'tema'],
      },
      {
        id: 'q-3',
        type: 'open',
        prompt: 'Em que momento do vídeo o assunto muda de direção?',
        explanation: 'Procure a transição na transcrição.',
        expectedIdeas: ranked.slice(0, 2).map((segment) => formatTimestamp(segment.startSeconds)),
      },
    ],
  };
}

export function localApplyToday(transcript: Transcript): ApplyTodayPlan {
  const concepts = topTerms(transcript.segments, 3);
  const suggestions = concepts.map((concept) => ({
    title: `Explique "${concept}" em uma frase`,
    detail: 'Feche o vídeo e escreva uma frase sua. Se não conseguir, releia só o trecho que faltou.',
    minutes: 5,
  }));
  suggestions.push({
    title: 'Use em uma decisão pequena',
    detail: 'Escolha uma decisão de hoje e aplique uma ideia do vídeo antes de decidir.',
    minutes: 5,
  });
  return {
    videoId: transcript.videoId,
    headline: 'Pequenas ações a partir deste vídeo',
    suggestions: suggestions.slice(0, 4),
  };
}

function bestSegments(transcript: Transcript, query: string, limit = 2): TranscriptSegment[] {
  const queryTerms = terms(query);
  let best: { segment: TranscriptSegment; score: number }[] = [];
  for (const segment of transcript.segments) {
    const text = segment.text.toLowerCase();
    const score = queryTerms.reduce((sum, term) => sum + (text.includes(term) ? 1 : 0), 0);
    if (score > 0) best.push({ segment, score });
  }
  best = best.sort((a, b) => b.score - a.score || a.segment.startSeconds - b.segment.startSeconds);
  return best.slice(0, limit).map((item) => item.segment);
}

export function localChat(transcript: Transcript, question: string): ChatAnswer {
  const matches = bestSegments(transcript, question, 2);
  if (matches.length === 0) {
    return {
      answer:
        'Não encontrei esse assunto na transcrição deste vídeo. Tente reformular com outras palavras ou peça algo que apareça no conteúdo.',
      references: [],
    };
  }
  return {
    answer: matches.map((segment) => segment.text).join(' '),
    references: matches.map((segment) => ({
      seconds: segment.startSeconds,
      label: truncate(segment.text, 54),
    })),
  };
}

export function localExplain(transcript: Transcript, concept: string): ChatAnswer {
  const matches = bestSegments(transcript, concept, 3);
  if (matches.length === 0) {
    return {
      answer: `O conceito "${concept}" não aparece na transcrição. Não vou inventar uma explicação a partir dele.`,
      references: [],
    };
  }
  return {
    answer: `O que o vídeo diz sobre "${concept}": ${matches
      .map((segment) => `${segment.text} [${formatTimestamp(segment.startSeconds)}]`)
      .join(' ')}`,
    references: matches.map((segment) => ({
      seconds: segment.startSeconds,
      label: truncate(segment.text, 54),
    })),
  };
}

export function localCompare(transcripts: Transcript[]): CompareResult {
  if (transcripts.length < 2) {
    return { commonIdeas: [], differences: [], contradictions: [], approaches: [] };
  }
  const sets = transcripts.map((transcript) => new Set(topTerms(transcript.segments, 12)));
  const [first, ...rest] = sets;
  const common = first ? [...first].filter((term) => rest.every((set) => set.has(term))) : [];
  const differences = transcripts.flatMap((_, index) => {
    const own = sets[index];
    if (!own) return [];
    return [...own]
      .filter((term) => sets.some((other, otherIndex) => otherIndex !== index && !other.has(term)))
      .slice(0, 3)
      .map((term) => `Vídeo ${index + 1}: ${term}`);
  });
  return {
    commonIdeas: common,
    differences,
    contradictions: [],
    approaches: transcripts.map((transcript, index) => `Vídeo ${index + 1}: ${truncate(transcript.segments[0]?.text ?? '', 70)}`),
  };
}
