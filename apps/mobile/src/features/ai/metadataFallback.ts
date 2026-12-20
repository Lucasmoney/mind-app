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

export interface DescriptionChapter {
  seconds: number;
  title: string;
  rawTimestamp: string;
}

export const TRANSCRIPT_SOURCE_BADGE = 'Fonte: Transcrição completa';
export const METADATA_LIMITATION_WARNING =
  'Análise limitada ao título, descrição e capítulos oficiais — nenhuma transcrição falada foi fornecida.';

export function formatChapterTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseTimestampToken(token: string): number | null {
  const parts = token.split(':').map(Number);
  if (parts.some((part) => !Number.isInteger(part) || part < 0)) return null;
  if (parts.length === 2) {
    const [minutes = 0, seconds = 0] = parts;
    if (seconds >= 60) return null;
    return minutes * 60 + seconds;
  }
  if (parts.length === 3) {
    const [hours = 0, minutes = 0, seconds = 0] = parts;
    if (minutes >= 60 || seconds >= 60) return null;
    return hours * 3600 + minutes * 60 + seconds;
  }
  return null;
}

function cleanChapterTitle(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^[\s\-–—:|•*.\])]+/, '')
    .replace(/[\s\-–—:|•([[]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts official chapter timestamps (e.g. `00:00 Intro`, `1:05:20 Parte 2`)
 * from a video's public description without scraping YouTube pages.
 */
export function parseDescriptionChapters(description: string): DescriptionChapter[] {
  if (!description || typeof description !== 'string') return [];
  const lines = description.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const seenSeconds = new Set<number>();
  const chapters: DescriptionChapter[] = [];

  const leadingPattern = /^\s*(?:[•*\-–—]|\d+[.)])?\s*[\[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]?\s*(?:[-–—:|]\s*)?(.+?)\s*$/;
  const trailingPattern = /^\s*(?:[•*\-–—]|\d+[.)])?\s*(.+?)\s*(?:[-–—:|]\s*)?[\[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]?\s*$/;

  for (const line of lines) {
    if (!line.trim()) continue;
    let rawTs: string | undefined;
    let rawTitle: string | undefined;

    const lead = leadingPattern.exec(line);
    if (lead?.[1] && lead[2]) {
      rawTs = lead[1];
      rawTitle = lead[2];
    } else {
      const trail = trailingPattern.exec(line);
      if (trail?.[1] && trail[2]) {
        rawTitle = trail[1];
        rawTs = trail[2];
      }
    }

    if (!rawTs || !rawTitle) continue;
    const seconds = parseTimestampToken(rawTs);
    if (seconds === null) continue;
    const title = cleanChapterTitle(rawTitle);
    if (title.length < 2) continue;
    if (seenSeconds.has(seconds)) continue;

    seenSeconds.add(seconds);
    chapters.push({ seconds, title, rawTimestamp: rawTs });
    if (chapters.length >= 60) break;
  }

  return chapters.sort((a, b) => a.seconds - b.seconds);
}

function cleanText(text: string): string {
  return text.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
}

function stripChapterLines(description: string): string {
  const lineTsPattern = /^\s*(?:[•*\-–—]|\d+[.)])?\s*[\[(]?(?:\d{1,2}:)?\d{1,2}:\d{2}[\])]?/;
  return description
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => !lineTsPattern.test(line))
    .join('\n');
}

function splitSentences(text: string): string[] {
  return cleanText(text)
    .split(/(?<=[.!?])\s+|\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 16);
}

function topMetadataTerms(video: AiVideoContext, extraText = '', limit = 6): string[] {
  const counts = new Map<string, number>();
  for (const word of terms(`${video.title} ${cleanText(video.description)} ${extraText}`)) {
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
  const chapters = parseDescriptionChapters(video.description);
  const narrativeText = chapters.length > 0 ? stripChapterLines(video.description) : video.description;
  const descSentences = splitSentences(narrativeText);
  const chapterText = chapters.map((chapter) => chapter.title).join(' ');
  const concepts = topMetadataTerms(video, chapterText, 8);
  const durationLabel =
    video.durationSeconds && video.durationSeconds > 0
      ? `Duração informada: ${formatTimestamp(video.durationSeconds)}. `
      : '';
  const limit = mode === 'short' ? 3 : mode === 'beginner' ? 4 : mode === 'detailed' ? 5 : 6;

  const chapterPoints = chapters
    .slice(0, Math.max(0, limit - 1))
    .map((chapter) => `[${formatChapterTimestamp(chapter.seconds)}] ${truncate(chapter.title, 110)}`);
  const narrativePoints = descSentences
    .slice(0, Math.max(1, limit - 1 - Math.min(chapterPoints.length, 3)))
    .map((sentence) => truncate(sentence, 130));

  const keyPoints = [
    `Título público: "${video.title}" (${video.channelName}).`,
    ...narrativePoints,
    ...chapterPoints,
  ].slice(0, limit);

  const descPreview = descSentences.slice(0, 3).join(' ');
  const chaptersSummary =
    chapters.length > 0
      ? ` A descrição oficial lista ${chapters.length} capítulos (${chapters
          .slice(0, 3)
          .map((chapter) => chapter.title)
          .join(' · ')}${chapters.length > 3 ? '…' : ''}).`
      : '';

  return {
    centralIdea: video.title,
    overview: `${METADATA_LIMITATION_WARNING} ${durationLabel}${
      descPreview
        ? `A descrição pública de ${video.channelName} indica: ${truncate(descPreview, 280)}${chaptersSummary}`
        : chapters.length > 0
          ? `A descrição pública de ${video.channelName} organiza o vídeo em ${chapters.length} capítulos.${chaptersSummary}`
          : `Apenas o título e o canal (${video.channelName}) estão disponíveis nos metadados públicos.`
    }`,
    keyPoints,
    concepts,
    arguments: [],
    examples: [],
    conclusion:
      'Para um resumo fiel das falas, argumentos e momentos do vídeo, cole a transcrição, importe um arquivo SRT/VTT ou busque a legenda oficial (OAuth).',
    timestamps: chapters.slice(0, 12).map((chapter) => ({
      seconds: chapter.seconds,
      label: chapter.title,
    })),
  };
}

export function localMetadataExplain(
  video: AiVideoContext,
  concept: string,
  _style: string,
): ChatAnswer {
  const needle = concept.trim().toLowerCase();
  const chapters = parseDescriptionChapters(video.description);
  const matchingChapters = chapters.filter((chapter) => chapter.title.toLowerCase().includes(needle));
  const haystack = `${video.title}\n${cleanText(stripChapterLines(video.description))}`;
  const sentences = splitSentences(haystack);
  const matches = sentences.filter((s) => s.toLowerCase().includes(needle));

  if (matches.length === 0 && matchingChapters.length === 0) {
    const chapterHint =
      chapters.length > 0
        ? `\n\nCapítulos listados na descrição oficial: ${chapters
            .slice(0, 5)
            .map((chapter) => `[${formatChapterTimestamp(chapter.seconds)}] ${chapter.title}`)
            .join(' · ')}.`
        : '';
    return {
      answer: `${METADATA_LIMITATION_WARNING}\n\nO termo "${concept}" não aparece explicitamente no título, na descrição nem nos capítulos públicos de "${video.title}". Sem a transcrição completa, o Mind AI não inventa o que o vídeo explica sobre esse ponto.${chapterHint}`,
      references: [],
    };
  }

  const lines: string[] = [];
  if (matchingChapters.length > 0) {
    lines.push(
      ...matchingChapters
        .slice(0, 3)
        .map((chapter) => `• [${formatChapterTimestamp(chapter.seconds)}] Capítulo oficial: ${chapter.title}`),
    );
  }
  if (matches.length > 0) {
    lines.push(...matches.slice(0, 3).map((s) => `• ${truncate(s, 180)}`));
  }

  return {
    answer: `${METADATA_LIMITATION_WARNING}\n\nNos metadados públicos de "${video.title}" (${video.channelName}), "${concept}" aparece no seguinte contexto:\n\n${lines.join('\n')}`,
    references: matchingChapters.slice(0, 4).map((chapter) => ({
      seconds: chapter.seconds,
      label: chapter.title,
    })),
  };
}

export function localMetadataMindMap(video: AiVideoContext): MindMapDraft {
  const chapters = parseDescriptionChapters(video.description);
  const concepts = topMetadataTerms(video, chapters.map((c) => c.title).join(' '), 5);
  const sentences = splitSentences(stripChapterLines(video.description));
  const nodes: MindMapDraftNode[] = [{ id: 'root', label: truncate(video.title, 44) }];

  if (chapters.length > 0) {
    chapters.slice(0, 6).forEach((chapter, idx) => {
      const id = `ch-${idx + 1}`;
      nodes.push({
        id,
        label: `${formatChapterTimestamp(chapter.seconds)} ${truncate(chapter.title, 34)}`,
        parentId: 'root',
      });
      const chapterTerms = terms(chapter.title);
      const relatedSentence = sentences.find((s) => {
        const lower = s.toLowerCase();
        return chapterTerms.some((term) => lower.includes(term));
      });
      if (relatedSentence) {
        nodes.push({ id: `${id}-d`, label: truncate(relatedSentence, 38), parentId: id });
      }
    });
    if (chapters.length < 3) {
      concepts
        .filter((concept) => !chapters.some((c) => c.title.toLowerCase().includes(concept)))
        .slice(0, 3 - chapters.length)
        .forEach((concept, idx) => {
          nodes.push({ id: `m-extra-${idx + 1}`, label: concept, parentId: 'root' });
        });
    }
  } else if (concepts.length === 0) {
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
  const chapters = parseDescriptionChapters(video.description);
  const concepts = topMetadataTerms(video, chapters.map((c) => c.title).join(' '), 4);
  const firstChapter = chapters[0];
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
        prompt: firstChapter
          ? `O capítulo "${firstChapter.title}" (${formatChapterTimestamp(firstChapter.seconds)}) anuncia qual ponto principal para você?`
          : concepts[0]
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
  const chapters = parseDescriptionChapters(video.description);
  const concepts = topMetadataTerms(video, chapters.map((c) => c.title).join(' '), 3);
  const chapterSuggestions = chapters.slice(0, 2).map((chapter, index) => ({
    title: `${index === 0 ? 'Explorar' : 'Praticar'} "${truncate(chapter.title, 34)}" (${formatChapterTimestamp(chapter.seconds)})`,
    detail:
      index === 0
        ? 'Assista ou revise esse capítulo da descrição oficial e anote em 3 linhas a ideia principal.'
        : 'Escolha um ponto prático desse bloco do vídeo para testar hoje em 10 minutos.',
    minutes: index === 0 ? 5 : 10,
  }));

  const suggestions = [
    {
      title: `Definir uma pergunta antes de ver "${truncate(video.title, 42)}"`,
      detail: 'Escreva em uma frase o que você quer extrair deste tema antes de consumir o conteúdo.',
      minutes: 3,
    },
    ...(chapterSuggestions.length > 0
      ? chapterSuggestions
      : concepts[0]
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
      detail: 'Se quiser ações específicas das falas do vídeo, cole a transcrição, importe SRT/VTT ou busque a legenda oficial.',
      minutes: 2,
    },
  ];

  return {
    videoId: video.id,
    headline:
      chapters.length > 0
        ? 'Ações preliminares (metadados e capítulos oficiais)'
        : 'Ações preliminares (apenas título e descrição)',
    suggestions: suggestions.slice(0, 4),
  };
}

export function localMetadataChat(video: AiVideoContext, question: string): ChatAnswer {
  const queryTerms = terms(question);
  const chapters = parseDescriptionChapters(video.description);
  const matchingChapters = chapters
    .map((chapter) => {
      const lower = chapter.title.toLowerCase();
      const hits = queryTerms.reduce((acc, t) => acc + (lower.includes(t) ? 1 : 0), 0);
      return { chapter, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3);

  const sentences = splitSentences(`${video.title}. ${video.channelName}. ${cleanText(stripChapterLines(video.description))}`);
  const scored = sentences
    .map((sentence) => {
      const lower = sentence.toLowerCase();
      const hits = queryTerms.reduce((acc, t) => acc + (lower.includes(t) ? 1 : 0), 0);
      return { sentence, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  if (scored.length === 0 && matchingChapters.length === 0) {
    return {
      answer: `${METADATA_LIMITATION_WARNING}\n\nNão encontrei essa informação no título, na descrição nem nos capítulos públicos de "${video.title}". Para responder perguntas sobre o que é dito no vídeo, cole a transcrição ou importe um arquivo SRT/VTT.`,
      references: [],
    };
  }

  const lines: string[] = [];
  if (matchingChapters.length > 0) {
    lines.push(
      ...matchingChapters.map(
        ({ chapter }) => `• [${formatChapterTimestamp(chapter.seconds)}] Capítulo: ${chapter.title}`,
      ),
    );
  }
  if (scored.length > 0) {
    lines.push(...scored.slice(0, 2).map((entry) => `• ${entry.sentence}`));
  }

  return {
    answer: `${METADATA_LIMITATION_WARNING}\n\nCom base apenas no título, descrição e capítulos públicos:\n${lines.join('\n')}`,
    references: matchingChapters.map(({ chapter }) => ({
      seconds: chapter.seconds,
      label: chapter.title,
    })),
  };
}
