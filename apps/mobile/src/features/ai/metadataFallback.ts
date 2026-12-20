import {
  formatTimestamp,
  terms,
  type ApplyTodayPlan,
  type ChatAnswer,
  type MindMapDraft,
  type MindMapDraftNode,
  type QuizDraft,
  type SummaryContent,
  type SummaryMode,
} from '@mind/core';

export interface AiVideoContext {
  id: string;
  title: string;
  channelName: string;
  description: string;
  durationSeconds?: number;
  categoryIds?: string[];
}

export const TRANSCRIPT_SOURCE_BADGE = 'Fonte: Transcrição fornecida';
export const METADATA_LIMITATION_WARNING =
  'Análise limitada ao título e descrição públicos — nenhuma transcrição completa foi fornecida.';

function cleanText(text: string): string {
  return text.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
}

function splitSentences(text: string): string[] {
  return cleanText(text)
    .split(/(?<=[.!?])\s+|\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 16);
}

function topMetadataTerms(video: AiVideoContext, limit = 6): string[] {
  const counts = new Map<string, number>();
  for (const word of terms(`${video.title} ${cleanText(video.description)}`)) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

function truncate(text: string, max = 140): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function localMetadataSummary(video: AiVideoContext, mode: SummaryMode): SummaryContent {
  const descSentences = splitSentences(video.description);
  const concepts = topMetadataTerms(video, 8);
  const durationLabel =
    video.durationSeconds && video.durationSeconds > 0
      ? `Duração informada: ${formatTimestamp(video.durationSeconds)}. `
      : '';
  const limit = mode === 'short' ? 3 : mode === 'beginner' ? 4 : mode === 'detailed' ? 5 : 6;
  const keyPoints = [
    `Título público: "${video.title}" (${video.channelName}).`,
    ...descSentences.slice(0, Math.max(1, limit - 1)).map((sentence) => truncate(sentence, 130)),
  ];

  const descPreview = descSentences.slice(0, 3).join(' ');
  return {
    centralIdea: video.title,
    overview: `${METADATA_LIMITATION_WARNING} ${durationLabel}${
      descPreview
        ? `A descrição pública de ${video.channelName} indica: ${truncate(descPreview, 320)}`
        : `Apenas o título e o canal (${video.channelName}) estão disponíveis nos metadados públicos.`
    }`,
    keyPoints,
    concepts,
    arguments: [],
    examples: [],
    conclusion:
      'Para um resumo fiel das falas, argumentos e momentos do vídeo, cole a transcrição ou importe um arquivo SRT/VTT.',
    timestamps: [],
  };
}

export function localMetadataExplain(
  video: AiVideoContext,
  concept: string,
  _style: string,
): ChatAnswer {
  const needle = concept.trim().toLowerCase();
  const haystack = `${video.title}\n${cleanText(video.description)}`;
  const sentences = splitSentences(haystack);
  const matches = sentences.filter((s) => s.toLowerCase().includes(needle));

  if (matches.length === 0) {
    return {
      answer: `${METADATA_LIMITATION_WARNING}\n\nO termo "${concept}" não aparece explicitamente no título nem na descrição pública de "${video.title}". Sem a transcrição completa, o Mind AI não inventa o que o vídeo explica sobre esse ponto.`,
      references: [],
    };
  }

  return {
    answer: `${METADATA_LIMITATION_WARNING}\n\nNos metadados públicos de "${video.title}" (${video.channelName}), "${concept}" aparece no seguinte contexto:\n\n${matches
      .slice(0, 3)
      .map((s) => `• ${truncate(s, 180)}`)
      .join('\n')}`,
    references: [],
  };
}

export function localMetadataMindMap(video: AiVideoContext): MindMapDraft {
  const concepts = topMetadataTerms(video, 5);
  const sentences = splitSentences(video.description);
  const nodes: MindMapDraftNode[] = [{ id: 'root', label: truncate(video.title, 44) }];

  if (concepts.length === 0) {
    nodes.push({ id: 'channel', label: `Canal: ${truncate(video.channelName, 36)}`, parentId: 'root' });
    nodes.push({ id: 'note', label: 'Sem transcrição (apenas metadados)', parentId: 'root' });
  } else {
    concepts.forEach((concept, idx) => {
      const id = `m-${idx + 1}`;
      nodes.push({ id, label: concept, parentId: 'root' });
      const match = sentences.find((s) => s.toLowerCase().includes(concept));
      if (match) {
        nodes.push({ id: `${id}-d`, label: truncate(match, 38), parentId: id });
      }
    });
  }

  return {
    title: `Mapa preliminar (metadados): ${truncate(video.title, 42)}`,
    nodes,
    edges: [],
  };
}

export function localMetadataQuiz(video: AiVideoContext): QuizDraft {
  const concepts = topMetadataTerms(video, 4);
  return {
    title: `Verificação preliminar (apenas metadados)`,
    questions: [
      {
        id: 'meta-q-1',
        type: 'open',
        prompt: `Antes ou depois de ver "${video.title}", o que você já sabe ou quer descobrir sobre esse tema?`,
        explanation: `${METADATA_LIMITATION_WARNING} Pergunta diagnóstica baseada no título.`,
        expectedIdeas: concepts.length > 0 ? concepts : [video.title],
      },
      {
        id: 'meta-q-2',
        type: 'open',
        prompt: concepts[0]
          ? `Como você definiria "${concepts[0]}" (citado nos metadados) com suas próprias palavras?`
          : `Qual é a pergunta central que o título "${video.title}" sugere responder?`,
        explanation: `${METADATA_LIMITATION_WARNING} Recuperação ativa preliminar sem acesso às falas do vídeo.`,
        expectedIdeas: concepts.slice(0, 2),
      },
      {
        id: 'meta-q-3',
        type: 'open',
        prompt: `Quais evidências ou exemplos você espera encontrar ao assistir ao conteúdo de ${video.channelName}?`,
        explanation: `${METADATA_LIMITATION_WARNING} Importe SRT/VTT ou cole a transcrição para gerar perguntas específicas das falas.`,
        expectedIdeas: concepts,
      },
    ],
  };
}

export function localMetadataApplyToday(video: AiVideoContext): ApplyTodayPlan {
  const concepts = topMetadataTerms(video, 3);
  const suggestions = [
    {
      title: `Definir uma pergunta antes de ver "${truncate(video.title, 42)}"`,
      detail: 'Escreva em uma frase o que você quer extrair deste tema antes de consumir o conteúdo.',
      minutes: 3,
    },
    ...(concepts[0]
      ? [
          {
            title: `Mapear o que já sabe sobre "${concepts[0]}"`,
            detail: 'Anote 3 pontos que você já conhece sobre o assunto citado no título/descrição para comparar depois.',
            minutes: 5,
          },
        ]
      : []),
    {
      title: 'Trazer a transcrição para aprofundar',
      detail: 'Se quiser ações específicas das falas do vídeo, importe um arquivo SRT/VTT ou cole a transcrição aqui.',
      minutes: 2,
    },
  ];

  return {
    videoId: video.id,
    headline: 'Ações preliminares (apenas título e descrição)',
    suggestions: suggestions.slice(0, 4),
  };
}

export function localMetadataChat(video: AiVideoContext, question: string): ChatAnswer {
  const queryTerms = terms(question);
  const sentences = splitSentences(`${video.title}. ${video.channelName}. ${cleanText(video.description)}`);
  const scored = sentences
    .map((sentence) => {
      const lower = sentence.toLowerCase();
      const hits = queryTerms.reduce((acc, t) => acc + (lower.includes(t) ? 1 : 0), 0);
      return { sentence, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  if (scored.length === 0) {
    return {
      answer: `${METADATA_LIMITATION_WARNING}\n\nNão encontrei essa informação no título nem na descrição pública de "${video.title}". Para responder perguntas sobre o que é dito no vídeo, cole a transcrição ou importe um arquivo SRT/VTT.`,
      references: [],
    };
  }

  return {
    answer: `${METADATA_LIMITATION_WARNING}\n\nCom base apenas no título e na descrição públicos:\n${scored
      .slice(0, 2)
      .map((entry) => `• ${entry.sentence}`)
      .join('\n')}`,
    references: [],
  };
}
