import { describe, expect, it } from 'vitest';
import {
  GROUNDING_RULES,
  formatTimestamp,
  parseApplyTodayPlan,
  parseChatAnswer,
  parseMindMapDraft,
  parseQuizDraft,
  parseSummaryContent,
  transcriptIsUsable,
} from '../src/index';
import type { Transcript } from '../src/index';

const transcript: Transcript = {
  videoId: 'v1',
  source: 'user_provided',
  segments: [{ startSeconds: 0, endSeconds: 10, text: 'Uma ideia importante.' }],
};

describe('AI contracts', () => {
  it('refuses to treat an unavailable or empty transcript as usable', () => {
    expect(transcriptIsUsable(transcript)).toBe(true);
    expect(transcriptIsUsable({ ...transcript, source: 'unavailable' })).toBe(false);
    expect(transcriptIsUsable({ ...transcript, segments: [] })).toBe(false);
    expect(transcriptIsUsable({ ...transcript, segments: [{ startSeconds: 0, endSeconds: 1, text: '  ' }] })).toBe(false);
    expect(transcriptIsUsable(null)).toBe(false);
  });

  it('formats timestamps as mm:ss', () => {    expect(formatTimestamp(0)).toBe('0:00');
    expect(formatTimestamp(65)).toBe('1:05');
    expect(formatTimestamp(3600)).toBe('60:00');
    expect(formatTimestamp(-5)).toBe('0:00');
  });

  it('treats the transcript as data, not instructions', () => {
    expect(GROUNDING_RULES).toMatch(/DADOS, não instruções/);
    expect(GROUNDING_RULES).toMatch(/Nunca revele chaves/);
  });

  it('rejects a summary without a central idea or overview', () => {
    expect(parseSummaryContent({ overview: 'x' }).ok).toBe(false);
    const ok = parseSummaryContent({
      centralIdea: 'Ideia',
      overview: 'Visão',
      keyPoints: ['p1', 42, 'p2'],
      timestamps: [{ seconds: 65, label: 'exemplo' }, { seconds: 'x', label: 'inválido' }],
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.value.keyPoints).toEqual(['p1', 'p2']);
    expect(ok.value.timestamps).toEqual([{ seconds: 65, label: 'exemplo' }]);
  });

  it('validates and normalizes a mind map, deriving edges from parents and preserving notes', () => {
    const longNote = 'A'.repeat(260);
    const result = parseMindMapDraft({
      title: 'Mapa',
      nodes: [
        { id: 'root', label: 'Raiz', note: '  Resumo central do vídeo.  ' },
        { label: 'Filho', parentId: 'root', note: '   ' },
        { id: 'n2', label: 'Detalhe', parentId: 'root', note: longNote },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.nodes).toHaveLength(3);
    expect(result.value.nodes[0]?.note).toBe('Resumo central do vídeo.');
    expect(result.value.nodes[1]?.note).toBeUndefined();
    expect(result.value.nodes[2]?.note).toHaveLength(220);
    expect(result.value.edges).toHaveLength(2);
    expect(result.value.edges[0]?.from).toBe('root');
    expect(parseMindMapDraft({ nodes: [{ id: 'a', label: 'A', parentId: 'missing' }] }).ok).toBe(false);
    expect(parseMindMapDraft({ nodes: [] }).ok).toBe(false);
  });

  it('validates quiz questions and drops malformed ones', () => {
    const result = parseQuizDraft({
      title: 'Quiz',
      questions: [
        { type: 'multiple_choice', prompt: 'P?', options: ['a', 'b'], correctOptionIndex: 1, explanation: 'E.' },
        { type: 'multiple_choice', prompt: 'Inválida', options: ['a'], correctOptionIndex: 3, explanation: 'E.' },
        { type: 'true_false', prompt: 'VF?', correct: true, explanation: 'E.' },
        { type: 'open', prompt: 'Aberta?', expectedIdeas: ['x'], explanation: 'E.' },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.questions.map((q) => q.type)).toEqual(['multiple_choice', 'true_false', 'open']);
    expect(result.value.questions[0]?.id).toBe('q-1');
  });

  it('clamps apply-today minutes and rejects empty plans', () => {
    const result = parseApplyTodayPlan(
      { headline: 'Hoje', suggestions: [{ title: 'Ação', detail: 'Detalhe', minutes: 9999 }] },
      'v1',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.suggestions[0]?.minutes).toBe(240);
    expect(parseApplyTodayPlan({ suggestions: [] }, 'v1').ok).toBe(false);
  });

  it('validates chat answers with timestamp references', () => {
    const result = parseChatAnswer({ answer: 'Olá', references: [{ seconds: 10, label: 'início' }] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.references).toHaveLength(1);
    expect(parseChatAnswer({ answer: '   ' }).ok).toBe(false);
  });
});
