import { describe, expect, it } from 'vitest';
import {
  localApplyToday,
  localChat,
  localCompare,
  localExplain,
  localMindMap,
  localQuiz,
  localSummary,
  terms,
} from '../src/index';
import type { Transcript } from '../src/index';

const transcript: Transcript = {
  videoId: 'v1',
  source: 'user_provided',
  segments: [
    { startSeconds: 0, endSeconds: 20, text: 'Aprender não é gravar. É mudar o que você consegue fazer com o que sabe.' },
    { startSeconds: 20, endSeconds: 50, text: 'A atenção é a primeira condição: sem foco não há codificação.' },
    { startSeconds: 50, endSeconds: 90, text: 'A recuperação ativa fortalece a memória porque você se esforça para lembrar.' },
    { startSeconds: 90, endSeconds: 130, text: 'Por exemplo, feche o vídeo e tente explicar com suas palavras.' },
    { startSeconds: 130, endSeconds: 170, text: 'A repetição espaçada revisa depois de um intervalo, não imediatamente.' },
    { startSeconds: 170, endSeconds: 200, text: 'Dormir bem consolida o aprendizado. Estudar mais trocando sono por quantidade costuma ser ruim.' },
  ],
};

const second: Transcript = {
  videoId: 'v2',
  source: 'user_provided',
  segments: [
    { startSeconds: 0, endSeconds: 30, text: 'A memória não funciona como um gravador. Ela reconstrói.' },
    { startSeconds: 30, endSeconds: 60, text: 'A prática distribuída e o sono ajudam a consolidar o que você estudou.' },
  ],
};

describe('local extractive AI', () => {
  it('normalizes terms and removes stopwords', () => {
    expect(terms('A atenção é a base do aprendizado')).toEqual(['atencao', 'base', 'aprendizado']);
  });

  it('extracts a summary with timestamps, points and concepts', () => {
    const summary = localSummary(transcript, 'detailed');
    expect(summary.centralIdea.length).toBeGreaterThan(10);
    expect(summary.overview.length).toBeGreaterThan(20);
    expect(summary.keyPoints.length).toBeGreaterThanOrEqual(3);
    expect(summary.timestamps[0]?.seconds).toBeGreaterThanOrEqual(0);
    expect(summary.concepts.length).toBeGreaterThan(0);
    expect(summary.conclusion).toContain('Dormir');
  });

  it('builds a small mind map whose parents exist', () => {
    const map = localMindMap(transcript);
    expect(map.nodes.length).toBeGreaterThan(1);
    const ids = new Set(map.nodes.map((node) => node.id));
    for (const node of map.nodes) {
      if (node.parentId) expect(ids.has(node.parentId)).toBe(true);
    }
    expect(map.nodes[0]?.parentId).toBeUndefined();
  });

  it('generates open questions only, with expected ideas', () => {
    const quiz = localQuiz(transcript);
    expect(quiz.questions.length).toBeGreaterThan(0);
    expect(quiz.questions.every((question) => question.type === 'open')).toBe(true);
    for (const question of quiz.questions) {
      if (question.type === 'open') expect(question.expectedIdeas.length).toBeGreaterThan(0);
    }
  });

  it('turns the transcript into small apply-today actions', () => {
    const plan = localApplyToday(transcript);
    expect(plan.videoId).toBe('v1');
    expect(plan.suggestions.length).toBeGreaterThan(0);
    expect(plan.suggestions.length).toBeLessThanOrEqual(4);
    expect(plan.suggestions.every((suggestion) => suggestion.minutes > 0)).toBe(true);
  });

  it('answers a chat question with timestamp references when covered', () => {
    const answer = localChat(transcript, 'O que é recuperação ativa?');
    expect(answer.references.length).toBeGreaterThan(0);
    expect(answer.answer.length).toBeGreaterThan(0);
  });

  it('admits when the video does not cover the question', () => {
    const answer = localChat(transcript, 'qual a capital da Mongólia');
    expect(answer.references).toEqual([]);
    expect(answer.answer).toMatch(/não encontrei/i);
  });

  it('refuses to invent an explanation for an absent concept', () => {
    const answer = localExplain(transcript, 'fotossíntese quântica');
    expect(answer.answer).toMatch(/não vou inventar/i);
    expect(answer.references).toEqual([]);
  });

  it('compares at least two transcripts and degrades honestly with one', () => {
    const comparison = localCompare([transcript, second]);
    expect(comparison.commonIdeas.length).toBeGreaterThan(0);
    expect(comparison.approaches).toHaveLength(2);
    expect(comparison.contradictions).toEqual([]);
    expect(localCompare([transcript])).toEqual({
      commonIdeas: [],
      differences: [],
      contradictions: [],
      approaches: [],
    });
  });
});
