import type { Quiz, QuizAnswer, QuizQuestion } from './types';

export interface QuizItemResult {
  questionId: string;
  type: QuizQuestion['type'];
  /** null for open questions, which are for self-review rather than auto-grading. */
  correct: boolean | null;
  earned: number;
  max: number;
  feedback: string;
  expectedIdeas?: string[];
}

export interface QuizResult {
  score: number;
  maxScore: number;
  percentage: number;
  items: QuizItemResult[];
  openQuestionIds: string[];
}

function answerFor(answers: readonly QuizAnswer[], questionId: string): QuizAnswer | undefined {
  return answers.find((answer) => answer.questionId === questionId);
}

/**
 * Objective questions are graded automatically. Open questions are never
 * auto-graded: they return the expected ideas for self-review, because a
 * keyword match is not an honest measure of understanding.
 */
export function scoreQuiz(quiz: Quiz, answers: readonly QuizAnswer[]): QuizResult {
  const items: QuizItemResult[] = [];
  let score = 0;
  let maxScore = 0;

  for (const question of quiz.questions) {
    const answer = answerFor(answers, question.id);
    if (question.type === 'multiple_choice') {
      const earned = answer?.optionIndex === question.correctOptionIndex ? 1 : 0;
      score += earned;
      maxScore += 1;
      items.push({
        questionId: question.id,
        type: question.type,
        correct: earned === 1,
        earned,
        max: 1,
        feedback: earned === 1 ? 'Correto.' : `Resposta correta: ${question.options[question.correctOptionIndex] ?? '—'}. ${question.explanation}`,
      });
    } else if (question.type === 'true_false') {
      const earned = answer?.boolean === question.correct ? 1 : 0;
      score += earned;
      maxScore += 1;
      items.push({
        questionId: question.id,
        type: question.type,
        correct: earned === 1,
        earned,
        max: 1,
        feedback: earned === 1 ? 'Correto.' : `A afirmação é ${question.correct ? 'verdadeira' : 'falsa'}. ${question.explanation}`,
      });
    } else {
      items.push({
        questionId: question.id,
        type: question.type,
        correct: null,
        earned: 0,
        max: 0,
        feedback: 'Pergunta aberta: compare sua resposta com as ideias esperadas. Não é corrigida automaticamente.',
        expectedIdeas: question.expectedIdeas,
      });
    }
  }

  return {
    score,
    maxScore,
    percentage: maxScore === 0 ? 0 : Math.round((score / maxScore) * 100),
    items,
    openQuestionIds: quiz.questions.filter((q) => q.type === 'open').map((q) => q.id),
  };
}
