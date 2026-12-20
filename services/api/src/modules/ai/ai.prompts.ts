import {
  GROUNDING_RULES,
  formatTimestamp,
  type SummaryMode,
  type Transcript,
} from '@mind/core';

/**
 * Prompt construction. Every task starts from GROUNDING_RULES (@mind/core):
 * answer only from the transcript, never invent moments, always cite mm:ss.
 */

export const MAX_TRANSCRIPT_CHARS = 120_000;

export const SYSTEM_ANALYST =
  'Você é o analisador de conteúdo do MIND, um app de aprendizado. Você lê transcrições de vídeos e devolve análise estruturada, sem opinião não fundamentada e sem sensacionalismo.';

export const SYSTEM_TUTOR =
  'Você é o tutor do MIND. Você responde dúvidas sobre um vídeo específico usando apenas a transcrição fornecida, cita o minuto das falas e admite quando algo não foi abordado.';

export function transcriptBlock(transcript: Transcript): string {
  const lines = transcript.segments
    .map((segment) => `[${formatTimestamp(segment.startSeconds)}] ${segment.text.trim()}`)
    .filter((line) => line.length > 6);
  const text = lines.join('\n');
  if (text.length <= MAX_TRANSCRIPT_CHARS) return text;
  return `${text.slice(0, MAX_TRANSCRIPT_CHARS)}\n[transcrição truncada por limite de tamanho]`;
}

function jsonShape(shape: string): string {
  return `Responda SOMENTE com um objeto JSON válido (sem markdown, sem comentários), no formato:\n${shape}`;
}

const SUMMARY_MODE_INSTRUCTION: Record<SummaryMode, string> = {
  short: 'Faça um resumo curto: ideia central, visão geral breve e os 3 a 5 pontos principais.',
  detailed: 'Faça um resumo detalhado: cubra argumentos, exemplos e conclusão, com timestamps.',
  beginner: 'Explique para quem nunca teve contato com o tema: linguagem simples, defina termos e use exemplos do próprio vídeo.',
  deep: 'Faça uma análise profunda: teses, argumentos, evidências, contradições internas e o que o autor deixa de fora.',
};

export function summaryPrompt(mode: SummaryMode, transcript: Transcript): string {
  return [
    GROUNDING_RULES,
    SUMMARY_MODE_INSTRUCTION[mode],
    jsonShape(
      '{"centralIdea": string, "overview": string, "keyPoints": string[], "concepts": string[], "arguments": string[], "examples": string[], "conclusion": string, "timestamps": [{"seconds": number, "label": string}]}',
    ),
    `Transcrição do vídeo:\n${transcriptBlock(transcript)}`,
  ].join('\n\n');
}

export interface VideoContext {
  title: string;
  channelName: string;
  description: string;
  durationSeconds?: number;
}

export function videoContextBlock(video: VideoContext): string {
  return [
    `Título: ${video.title}`,
    `Canal: ${video.channelName}`,
    ...(video.durationSeconds ? [`Duração: ${formatTimestamp(video.durationSeconds)}`] : []),
    `Descrição: ${video.description.slice(0, 4000) || '(vazia)'}`,
  ].join('\n');
}

/**
 * Used only when no transcript exists. It may analyze public metadata, but it
 * must never pretend to have watched the video.
 */
export function summaryMetadataPrompt(mode: SummaryMode, video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Não afirme o que o vídeo mostra, não invente argumentos, exemplos ou momentos, e NÃO cite timestamps.',
    'A visão geral deve começar dizendo que a análise é limitada ao título e à descrição.',
    SUMMARY_MODE_INSTRUCTION[mode],
    jsonShape(
      '{"centralIdea": string, "overview": string, "keyPoints": string[], "concepts": string[], "arguments": string[], "examples": string[], "conclusion": string, "timestamps": []}',
    ),
    `Metadados do vídeo:\n${videoContextBlock(video)}`,
  ].join('\n\n');
}

export function explainMetadataPrompt(concept: string, style: string, video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Deixe explícito na primeira frase que a explicação se limita aos metadados do vídeo e ao contexto geral do tema citado, sem acesso ao conteúdo completo do vídeo. NÃO cite timestamps.',
    EXPLAIN_STYLES[style] ?? EXPLAIN_STYLES.simple,
    `Explique o conceito "${concept}" relacionando apenas com o que consta nos metadados abaixo.`,
    `Metadados do vídeo:\n${videoContextBlock(video)}`,
  ].join('\n\n');
}

export function mindMapMetadataPrompt(video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Monte um mapa mental preliminar baseado apenas nos temas declarados no título e na descrição, sem inventar momentos do vídeo.',
    jsonShape('{"title": string, "nodes": [{"id": string, "label": string, "parentId"?: string}]}'),
    'Use ids curtos e estáveis (ex.: "root", "n1", "n1-a"). Todo nó, exceto a raiz, deve ter parentId apontando para um nó existente.',
    `Metadados do vídeo:\n${videoContextBlock(video)}`,
  ].join('\n\n');
}

export function quizMetadataPrompt(video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Crie um quiz diagnóstico preliminar de 3 a 5 perguntas sobre os tópicos declarados nos metadados, deixando claro na explicação que se trata de verificação baseada nos metadados (não no vídeo completo), e NÃO inclua timestampSeconds.',
    jsonShape(
      '{"title": string, "questions": [{"id": string, "type": "multiple_choice" | "true_false" | "open", "prompt": string, "explanation": string, "options"?: string[], "correctOptionIndex"?: number, "correct"?: boolean, "expectedIdeas"?: string[]}]}',
    ),
    `Metadados do vídeo:\n${videoContextBlock(video)}`,
  ].join('\n\n');
}

export function applyTodayMetadataPrompt(video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Sugira de 2 a 4 ações pequenas e práticas para HOJE com base apenas no tema declarado nos metadados, deixando claro no headline que a análise se limita ao título e à descrição.',
    jsonShape(
      '{"headline": string, "suggestions": [{"title": string, "detail": string, "minutes": number, "categoryId"?: string}]}',
    ),
    `Metadados do vídeo:\n${videoContextBlock(video)}`,
  ].join('\n\n');
}

const EXPLAIN_STYLES: Record<string, string> = {
  simple: 'Explique em linguagem simples, como para alguém sem base no assunto.',
  examples: 'Explique usando os exemplos concretos que aparecem na transcrição.',
  analogy: 'Explique por analogia, deixando claro onde a analogia deixa de valer.',
  how_it_works: 'Explique mecanismo por mecanismo, na ordem em que o vídeo apresenta.',
  compare: 'Compare o conceito com ideias próximas mencionadas no vídeo, dizendo o que as diferencia.',
  step_by_step: 'Explique em passos numerados.',
};

export function explainPrompt(concept: string, style: string, transcript: Transcript): string {
  return [
    GROUNDING_RULES,
    EXPLAIN_STYLES[style] ?? EXPLAIN_STYLES.simple,
    `Explique o conceito "${concept}" usando apenas o que o vídeo diz sobre ele. Responda em texto corrido, com parágrafos curtos e o minuto entre parênteses quando citar uma fala.`,
    `Transcrição do vídeo:\n${transcriptBlock(transcript)}`,
  ].join('\n\n');
}

export function chatPrompt(
  question: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  transcript: Transcript,
): string {
  const historyBlock =
    history.length > 0
      ? `Conversa até agora:\n${history.map((message) => `${message.role === 'user' ? 'Pessoa' : 'Tutor'}: ${message.content}`).join('\n')}\n\n`
      : '';
  return [
    GROUNDING_RULES,
    jsonShape('{"answer": string, "references": [{"seconds": number, "label": string}]}'),
    `${historyBlock}Pergunta: ${question}`,
    `Transcrição do vídeo:\n${transcriptBlock(transcript)}`,
  ].join('\n\n');
}

export function mindMapPrompt(transcript: Transcript): string {
  return [
    GROUNDING_RULES,
    'Monte um mapa mental radial da ideia central do vídeo: um nó raiz com o tema, e ramos para os conceitos principais e subconceitos.',
    jsonShape(
      '{"title": string, "nodes": [{"id": string, "label": string, "parentId"?: string}]}',
    ),
    'Use ids curtos e estáveis (ex.: "root", "n1", "n1-a"). Todo nó, exceto a raiz, deve ter parentId apontando para um nó existente.',
    `Transcrição do vídeo:\n${transcriptBlock(transcript)}`,
  ].join('\n\n');
}

export function quizPrompt(transcript: Transcript): string {
  return [
    GROUNDING_RULES,
    'Crie um quiz de 5 perguntas sobre o vídeo: misture múltipla escolha, verdadeiro/falso e uma pergunta aberta. Cada explicação deve citar o porquê com base na transcrição.',
    jsonShape(
      '{"title": string, "questions": [{"id": string, "type": "multiple_choice" | "true_false" | "open", "prompt": string, "explanation": string, "timestampSeconds"?: number, "options"?: string[], "correctOptionIndex"?: number, "correct"?: boolean, "expectedIdeas"?: string[]}]}',
    ),
    `Transcrição do vídeo:\n${transcriptBlock(transcript)}`,
  ].join('\n\n');
}

export function applyTodayPrompt(transcript: Transcript): string {
  return [
    GROUNDING_RULES,
    'Sugira de 3 a 5 ações pequenas e concretas que a pessoa pode fazer HOJE com o que o vídeo ensina. Cada sugestão leva menos de 30 minutos e usa apenas ideias presentes na transcrição.',
    jsonShape(
      '{"headline": string, "suggestions": [{"title": string, "detail": string, "minutes": number, "categoryId"?: string}]}',
    ),
    `Transcrição do vídeo:\n${transcriptBlock(transcript)}`,
  ].join('\n\n');
}

export function comparePrompt(transcripts: Transcript[], question?: string): string {
  const blocks = transcripts
    .map((transcript, index) => `--- Vídeo ${index + 1} (${transcript.videoId}) ---\n${transcriptBlock(transcript)}`)
    .join('\n\n');
  return [
    GROUNDING_RULES,
    `Compare os ${transcripts.length} vídeos abaixo${question ? `, respondendo à pergunta: "${question}"` : ''}. Aponte apenas o que está de fato nas transcrições.`,
    jsonShape(
      '{"commonIdeas": string[], "differences": string[], "contradictions": string[], "approaches": string[]}',
    ),
    blocks,
  ].join('\n\n');
}
