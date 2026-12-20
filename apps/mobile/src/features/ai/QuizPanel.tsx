import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { AiFailure, Quiz, QuizAnswer, QuizResult, Transcript } from '@mind/core';
import { scoreQuiz } from '@mind/core';
import { Check, X } from 'lucide-react-native';
import { colors, radius } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Text } from '@/components/ui/Text';
import { aiQuiz, type AiVideoContext } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { DEMO_QUIZZES } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';
import { useEconomyStore } from '@/state/economy';
import { useUiStore } from '@/state/ui';
import { uid } from '@/lib/format';

interface Props {
  videoId: string;
  categoryId?: string;
  transcript: Transcript | null;
  video?: AiVideoContext;
}

export function QuizPanel({ videoId, categoryId, transcript, video }: Props) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, QuizAnswer>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saveQuiz = useLibraryStore((state) => state.saveQuiz);
  const recordAttempt = useLibraryStore((state) => state.recordAttempt);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);
  const demo = DEMO_QUIZZES[videoId];

  const loadDemo = () => {
    if (!demo) return;
    setQuiz(demo);
    setAnswers({});
    setResult(null);
    setNotice(null);
  };

  const generate = async () => {
    setLoading(true);
    setError(null);
    const outcome = await aiQuiz(transcript, videoId, video);
    setLoading(false);
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    setQuiz({
      id: uid('quiz'),
      videoId,
      title: outcome.value.title,
      questions: outcome.value.questions,
      createdAt: new Date().toISOString(),
      source: outcome.mode === 'api' ? 'ai' : 'local',
    });
    setNotice(outcome.grounding === 'metadata_only' || outcome.mode === 'local_extractive' ? outcome.notice : null);
    setAnswers({});
    setResult(null);
  };

  const setAnswer = (questionId: string, patch: Partial<QuizAnswer>) => {
    setAnswers((current) => ({
      ...current,
      [questionId]: { questionId, ...current[questionId], ...patch },
    }));
  };

  const submit = () => {
    if (!quiz) return;
    const list = Object.values(answers);
    const scored = scoreQuiz(quiz, list);
    setResult(scored);
    saveQuiz(quiz);
    recordAttempt({
      id: uid('attempt'),
      quizId: quiz.id,
      answers: list,
      score: scored.score,
      maxScore: scored.maxScore,
      completedAt: new Date().toISOString(),
    });
    const outcome = award({ activity: 'quiz', contentId: videoId, ...(categoryId ? { categoryId } : {}) });
    if (outcome.ok && outcome.granted) {
      showToast(`Quiz concluído: +${outcome.granted.xp} XP · +${outcome.granted.coins} moedas`, 'reward');
    } else {
      showToast('Quiz registrado.');
    }
  };

  const itemResult = (questionId: string) => result?.items.find((item) => item.questionId === questionId);

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button label={loading ? 'Gerando…' : 'Gerar quiz com Mind AI'} size="sm" onPress={() => void generate()} disabled={loading} />
        {demo ? <Button label="Usar quiz de demonstração" size="sm" variant="secondary" onPress={loadDemo} /> : null}
      </View>

      {notice ? (
        <Text variant="caption" color={colors.textMuted}>
          {notice}
        </Text>
      ) : null}

      {error ? <AiErrorNotice error={error} /> : null}

      {quiz ? (
        <View style={{ gap: 20 }}>
          <View style={{ gap: 4 }}>
            <Text variant="subheading">{quiz.title}</Text>
            <Text variant="caption" color={colors.textMuted}>
              {quiz.questions.length} perguntas · {quiz.source === 'demo' ? 'demonstração' : quiz.source === 'ai' ? 'Mind AI' : 'modo local'}
            </Text>
          </View>

          {quiz.questions.map((question, index) => {
            const answer = answers[question.id];
            const feedback = itemResult(question.id);
            return (
              <View key={question.id} style={{ gap: 10 }}>
                <Text variant="bodyStrong">
                  {index + 1}. {question.prompt}
                </Text>

                {question.type === 'multiple_choice'
                  ? question.options.map((option, optionIndex) => {
                      const selected = answer?.optionIndex === optionIndex;
                      const correct = result ? optionIndex === question.correctOptionIndex : false;
                      return (
                        <Pressable
                          key={option}
                          onPress={() => !result && setAnswer(question.id, { optionIndex })}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                          style={[
                            rowStyle,
                            {
                              borderColor: result
                                ? correct
                                  ? colors.text
                                  : selected
                                    ? colors.danger
                                    : colors.line
                                : selected
                                  ? colors.text
                                  : colors.line,
                            },
                          ]}
                        >
                          <Text variant="small" style={{ flex: 1 }}>{option}</Text>
                          {result && correct ? <Check size={14} color={colors.text} /> : null}
                          {result && selected && !correct ? <X size={14} color={colors.danger} /> : null}
                        </Pressable>
                      );
                    })
                  : null}

                {question.type === 'true_false'
                  ? ([
                      { value: true, label: 'Verdadeiro' },
                      { value: false, label: 'Falso' },
                    ] as const).map((option) => {
                      const selected = answer?.boolean === option.value;
                      const correct = result ? option.value === question.correct : false;
                      return (
                        <Pressable
                          key={option.label}
                          onPress={() => !result && setAnswer(question.id, { boolean: option.value })}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                          style={[
                            rowStyle,
                            {
                              borderColor: result
                                ? correct
                                  ? colors.text
                                  : selected
                                    ? colors.danger
                                    : colors.line
                                : selected
                                  ? colors.text
                                  : colors.line,
                            },
                          ]}
                        >
                          <Text variant="small" style={{ flex: 1 }}>{option.label}</Text>
                          {result && correct ? <Check size={14} color={colors.text} /> : null}
                          {result && selected && !correct ? <X size={14} color={colors.danger} /> : null}
                        </Pressable>
                      );
                    })
                  : null}

                {question.type === 'open' ? (
                  <Field
                    value={answer?.text ?? ''}
                    onChangeText={(text) => setAnswer(question.id, { text })}
                    placeholder="Escreva com suas palavras..."
                    multiline
                    editable={!result}
                  />
                ) : null}

                {feedback ? (
                  <View style={{ gap: 4 }}>
                    <Text variant="caption" color={feedback.correct === null ? colors.textMuted : feedback.correct ? colors.textSecondary : colors.danger}>
                      {feedback.feedback}
                    </Text>
                    {feedback.expectedIdeas?.length ? (
                      <Text variant="caption" color={colors.textMuted}>
                        Ideias esperadas: {feedback.expectedIdeas.join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}

          {result ? (
            <View style={{ gap: 10 }}>
              <Text variant="bodyStrong">
                Resultado: {result.score}/{result.maxScore} ({result.percentage}%)
              </Text>
              {result.openQuestionIds.length ? (
                <Text variant="caption" color={colors.textMuted}>
                  Perguntas abertas não são corrigidas automaticamente. Compare com as ideias esperadas.
                </Text>
              ) : null}
              <Button
                label="Refazer"
                variant="secondary"
                size="sm"
                onPress={() => {
                  setAnswers({});
                  setResult(null);
                }}
              />
            </View>
          ) : (
            <Button label="Corrigir" onPress={submit} />
          )}
        </View>
      ) : null}
    </View>
  );
}

const rowStyle = {
  borderWidth: 1,
  borderRadius: radius.md,
  paddingHorizontal: 14,
  paddingVertical: 11,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 8,
  backgroundColor: colors.surface,
};
