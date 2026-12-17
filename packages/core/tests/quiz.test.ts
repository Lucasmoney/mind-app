import { describe, expect, it } from 'vitest';
import { scoreQuiz } from '../src/index';
import type { Quiz } from '../src/index';

const quiz: Quiz = {
  id: 'quiz-1',
  title: 'Teste',
  createdAt: '2026-12-16T12:00:00.000Z',
  source: 'demo',
  questions: [
    {
      id: 'q1',
      type: 'multiple_choice',
      prompt: 'Quanto é 2 + 2?',
      options: ['3', '4', '5'],
      correctOptionIndex: 1,
      explanation: 'Dois mais dois são quatro.',
    },
    {
      id: 'q2',
      type: 'true_false',
      prompt: 'O céu é verde.',
      correct: false,
      explanation: 'Em condições normais, não.',
    },
    {
      id: 'q3',
      type: 'open',
      prompt: 'Explique com suas palavras.',
      explanation: 'Autoavaliação.',
      expectedIdeas: ['clareza', 'exemplo'],
    },
  ],
};

describe('quiz scoring', () => {
  it('grades objective questions and never auto-grades open ones', () => {
    const result = scoreQuiz(quiz, [
      { questionId: 'q1', optionIndex: 1 },
      { questionId: 'q2', boolean: false },
      { questionId: 'q3', text: 'Uma resposta qualquer com clareza.' },
    ]);
    expect(result.score).toBe(2);
    expect(result.maxScore).toBe(2);
    expect(result.percentage).toBe(100);
    expect(result.openQuestionIds).toEqual(['q3']);
    const open = result.items.find((item) => item.questionId === 'q3');
    expect(open?.correct).toBeNull();
    expect(open?.max).toBe(0);
    expect(open?.expectedIdeas).toEqual(['clareza', 'exemplo']);
  });

  it('marks wrong answers and explains the correction', () => {
    const result = scoreQuiz(quiz, [
      { questionId: 'q1', optionIndex: 0 },
      { questionId: 'q2', boolean: true },
    ]);
    expect(result.score).toBe(0);
    expect(result.items[0]?.correct).toBe(false);
    expect(result.items[0]?.feedback).toContain('4');
  });

  it('handles missing answers honestly', () => {
    const result = scoreQuiz(quiz, []);
    expect(result.score).toBe(0);
    expect(result.maxScore).toBe(2);
    expect(result.percentage).toBe(0);
  });
});
