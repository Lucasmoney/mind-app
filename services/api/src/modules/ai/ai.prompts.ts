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
  short:
    'Faça um resumo curto, denso e incisivo: capture a tese central em 1–2 frases diretas, sintetize a visão geral com clareza e entregue os insights essenciais sem enchimento.',
  detailed:
    'Faça um resumo detalhado e estruturado: desenvolva uma síntese completa da narrativa, conecte argumentos e evidências, destaque exemplos concretos e amarre com timestamps precisos.',
  beginner:
    'Explique para quem nunca teve contato com o tema: mantenha profundidade conceitual com linguagem acessível, defina cada termo técnico de forma clara e ancore nos exemplos do próprio conteúdo.',
  deep:
    'Faça uma análise profunda e crítica: disseque teses, cadeias de raciocínio, pressupostos, nuances, eventuais tensões ou limites da abordagem e implicações práticas.',
};

const SUMMARY_STRUCTURE_GUIDE = [
  'Estrutura obrigatória de cada campo:',
  '- centralIdea: tese principal em 1–2 frases diretas capturando o valor central.',
  '- overview: síntese estruturada em 2–3 parágrafos claros (separados por \\n\\n).',
  '- keyPoints: 6 a 8 insights substantivos e específicos (com citação mm:ss quando houver transcrição).',
  '- concepts: 5 a 8 conceitos, termos ou frameworks essenciais.',
  '- arguments: 3 a 5 argumentos ou cadeias de raciocínio centrais.',
  '- examples: 2 a 4 exemplos, casos ou ilustrações concretas.',
  '- conclusion: fechamento prático e memorável.',
].join('\n');

export function summaryPrompt(mode: SummaryMode, transcript: Transcript): string {
  return [
    GROUNDING_RULES,
    SUMMARY_MODE_INSTRUCTION[mode],
    SUMMARY_STRUCTURE_GUIDE,
    '- timestamps: 4 a 8 momentos-chave da transcrição com {"seconds": number, "label": string}.',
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
    'Não afirme o que o vídeo mostra, não invente argumentos, exemplos ou momentos específicos do vídeo, e NÃO cite timestamps.',
    'A visão geral deve começar dizendo exatamente: "Análise limitada ao título e à descrição." e desenvolver uma síntese conceitual rica em 2–3 parágrafos a partir dos tópicos declarados.',
    SUMMARY_MODE_INSTRUCTION[mode],
    SUMMARY_STRUCTURE_GUIDE,
    '- timestamps: sempre [] (array vazio, pois não há transcrição).',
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

const MINDMAP_STRUCTURE_GUIDE = [
  'Construa um mapa mental bem desenvolvido e visualmente equilibrado com **12 a 18 nós distribuídos em 3 níveis**:',
  '- Nível 1 — Raiz (`id: "root"`): tópico central nítido (máx. 44 caracteres, sem `parentId`).',
  '- Nível 2 — 4 a 5 pilares primários (`n1`..`n5`, `parentId: "root"`): ideias principais, mecanismos ou capítulos (2 a 5 palavras cada).',
  '- Nível 3 — 2 a 3 nós filhos concretos por pilar (`n1-a`, `n1-b`, ...): conceitos específicos, exemplos, contrastes ou aprendizados práticos (3 a 7 palavras cada; nunca palavras soltas ou vagas).',
  '- Campo opcional `"note"` em CADA nó: 1 frase explicativa concisa (até 200 caracteres) fundamentada no conteúdo, para que tocar no nó revele profundidade real.',
  'Use ids curtos e estáveis (`"root"`, `"n1"`, `"n1-a"`...). Todo nó, exceto `"root"`, deve ter `parentId` apontando para um id existente.',
].join('\n');

export function mindMapMetadataPrompt(video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Nunca invente timestamps nem afirme ter assistido ao vídeo; derive pilares conceituais ricos e honestos a partir do tema e dos tópicos declarados nos metadados.',
    MINDMAP_STRUCTURE_GUIDE,
    jsonShape('{"title": string, "nodes": [{"id": string, "label": string, "parentId"?: string, "note"?: string}]}'),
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

const APPLY_TODAY_GUIDE = [
  'Gere **4 a 5 micro-ações concretas e de alta alavancagem** para a pessoa executar HOJE (entre 5 e 25 minutos cada, zero conselho genérico).',
  '- headline: 1 frase direta e motivadora com o tema prático do plano.',
  '- suggestions: cada item deve conter:',
  '  - title: título curto começando com verbo de ação.',
  '  - detail: formatado com clareza contendo "**Passo a passo:**" (2 a 3 passos objetivos) e "**Resultado esperado:**" (o que muda ainda hoje).',
  '  - minutes: duração realista entre 5 e 25 minutos.',
  '  - categoryId: identificador curto de categoria do tema (ex.: "productivity", "philosophy", "tech", "finance", "health", "learning").',
].join('\n');

export function applyTodayMetadataPrompt(video: VideoContext): string {
  return [
    GROUNDING_RULES,
    'ATENÇÃO: NÃO há transcrição disponível. Analise SOMENTE o título, o canal e a descrição.',
    'Deixe claro no headline que o plano foi derivado apenas do título e da descrição, sem acesso ao vídeo completo, mantendo as ações práticas focadas no tema declarado.',
    APPLY_TODAY_GUIDE,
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
    'Monte um mapa mental radial completo a partir da transcrição do vídeo.',
    MINDMAP_STRUCTURE_GUIDE,
    jsonShape(
      '{"title": string, "nodes": [{"id": string, "label": string, "parentId"?: string, "note"?: string}]}',
    ),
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
    'Transforme os aprendizados reais da transcrição em ações executáveis ainda hoje, usando apenas ideias presentes no vídeo.',
    APPLY_TODAY_GUIDE,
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
