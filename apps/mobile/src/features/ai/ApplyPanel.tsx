import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { AiFailure, ApplyTodayPlan, Transcript } from '@mind/core';
import { Check, Clock, ListChecks } from 'lucide-react-native';
import { colors, fonts } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { aiApplyToday, type AiSuccess, type AiVideoContext } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { AiModelBadge } from './AiModelBadge';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

interface Props {
  videoId: string;
  categoryId?: string;
  transcript: Transcript | null;
  video?: AiVideoContext;
  autoRun?: boolean;
}

export function ApplyPanel({ videoId, categoryId, transcript, video, autoRun }: Props) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<AiSuccess<ApplyTodayPlan> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);
  const [createdByIndex, setCreatedByIndex] = useState<Record<number, string>>({});
  const [checkedByIndex, setCheckedByIndex] = useState<Record<number, boolean>>({});
  const autoRanRef = useRef(false);
  const createMission = useEconomyStore((state) => state.createMissionFromSuggestion);
  const award = useEconomyStore((state) => state.award);
  const addNote = useLibraryStore((state) => state.addNote);
  const showToast = useUiStore((state) => state.showToast);

  const generate = async () => {
    setLoading(true);
    setError(null);
    setCreatedByIndex({});
    setCheckedByIndex({});
    const res = await aiApplyToday(transcript, videoId, video);
    setLoading(false);
    if (res.ok) {
      setOutcome(res);
    } else {
      setError(res.error);
    }
  };

  useEffect(() => {
    if (autoRun && !autoRanRef.current) {
      autoRanRef.current = true;
      void generate();
    }
  }, [autoRun]);

  const plan = outcome?.value ?? null;

  const makeMission = (suggestion: ApplyTodayPlan['suggestions'][number], index: number) => {
    if (createdByIndex[index]) return;
    const mission = createMission({
      title: suggestion.title,
      description: suggestion.detail,
      minutes: suggestion.minutes,
      videoId,
      ...(categoryId ? { categoryId } : {}),
    });
    setCreatedByIndex((current) => ({ ...current, [index]: mission.id }));
    showToast('Missão criada. Você decide quando fazer.');
  };

  const makeAllMissions = () => {
    if (!plan) return;
    const next: Record<number, string> = { ...createdByIndex };
    let added = 0;
    plan.suggestions.forEach((suggestion, index) => {
      if (next[index]) return;
      const mission = createMission({
        title: suggestion.title,
        description: suggestion.detail,
        minutes: suggestion.minutes,
        videoId,
        ...(categoryId ? { categoryId } : {}),
      });
      next[index] = mission.id;
      added += 1;
    });
    if (added > 0) {
      setCreatedByIndex(next);
      showToast(`${added} ${added === 1 ? 'missão criada' : 'missões criadas'}. Você decide o ritmo.`);
    }
  };

  const toggleChecked = (index: number) => {
    setCheckedByIndex((current) => ({ ...current, [index]: !current[index] }));
  };

  const makeNote = () => {
    if (!plan) return;
    const note = addNote({
      videoId,
      title: `Aplicar hoje: ${video?.title ?? videoId}`,
      body: plan.suggestions
        .map((suggestion, index) => `${index + 1}. ${suggestion.title}\n${suggestion.detail} (${suggestion.minutes} min)`)
        .join('\n\n'),
      tags: ['aplicar', 'mind-ai'],
    });
    const reward = award({
      activity: 'note',
      contentId: note.id,
      ...(categoryId ? { categoryId } : {}),
    });
    if (reward.ok && reward.granted) {
      showToast(`Plano salvo: +${reward.granted.xp} XP · +${reward.granted.coins} moedas`, 'reward');
    } else {
      showToast('Plano salvo como anotação.');
    }
  };

  const totalMinutes = plan ? plan.suggestions.reduce((sum, item) => sum + item.minutes, 0) : 0;
  const remainingToCreate = plan ? plan.suggestions.filter((_, idx) => !createdByIndex[idx]).length : 0;
  const completedCount = plan ? plan.suggestions.filter((_, idx) => Boolean(checkedByIndex[idx])).length : 0;
  const showNotice = outcome && (outcome.grounding === 'metadata_only' || outcome.mode === 'local_extractive');

  return (
    <View style={{ gap: 16 }}>
      <Text variant="small" color={colors.textMuted}>
        {transcript
          ? 'Pequenas ações reais a partir do vídeo. Marque o que fizer hoje ou transforme em missões no seu ritmo.'
          : 'Sem transcrição, as sugestões são preliminares e partem apenas do tema anunciado no título e na descrição.'}
      </Text>

      <Button
        label={loading ? 'Buscando ações…' : plan ? 'Gerar novas ações' : 'Como posso usar isso hoje?'}
        onPress={() => void generate()}
        disabled={loading}
      />

      {error ? <AiErrorNotice error={error} /> : null}

      {outcome && plan ? (
        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <Text variant="caption" color="#B3B3B3">
              {plan.suggestions.length} {plan.suggestions.length === 1 ? 'ação' : 'ações'} · {totalMinutes} min total
              {completedCount > 0 ? ` · ${completedCount} feita${completedCount > 1 ? 's' : ''}` : ''}
            </Text>
            <AiModelBadge
              mode={outcome.mode}
              provider={outcome.provider}
              model={outcome.model}
              offlineLabel="Modo local · configurar servidor"
            />
          </View>

          {showNotice ? (
            <Text variant="caption" color={colors.textMuted}>
              {outcome.notice}
            </Text>
          ) : null}

          <Text variant="subheading">{plan.headline}</Text>

          {plan.suggestions.map((suggestion, index) => {
            const done = Boolean(createdByIndex[index]);
            const checked = Boolean(checkedByIndex[index]);
            const detailLines = suggestion.detail
              .replace(/\r\n/g, '\n')
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean);

            return (
              <View
                key={`${suggestion.title}-${index}`}
                style={{
                  borderWidth: 1,
                  borderColor: checked ? '#2F2F2F' : '#262626',
                  borderRadius: 12,
                  padding: 14,
                  gap: 10,
                  backgroundColor: checked ? '#0B0B0B' : '#111111',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={`Marcar ${suggestion.title}`}
                    onPress={() => toggleChecked(index)}
                    hitSlop={8}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: checked ? '#FFFFFF' : '#333333',
                      backgroundColor: checked ? '#FFFFFF' : '#080808',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: 1,
                    }}
                  >
                    {checked ? <Check size={13} color="#000000" strokeWidth={2.4} /> : null}
                  </Pressable>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text
                      variant="bodyStrong"
                      color={checked ? '#7A7A7A' : '#FFFFFF'}
                      style={{ textDecorationLine: checked ? 'line-through' : 'none' }}
                    >
                      {suggestion.title}
                    </Text>
                    <View style={{ gap: 4 }}>
                      {detailLines.map((line, lineIdx) => (
                        <Text
                          key={`${index}-line-${lineIdx}`}
                          variant="small"
                          color={checked ? '#666666' : '#B3B3B3'}
                          style={{ lineHeight: 20 }}
                        >
                          {line}
                        </Text>
                      ))}
                    </View>
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingTop: 2,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Clock size={12} color="#7A7A7A" strokeWidth={1.5} />
                    <Text variant="caption" color="#B3B3B3" style={{ fontFamily: fonts.medium }}>
                      {suggestion.minutes} min
                    </Text>
                  </View>
                  <Button
                    label={done ? 'Missão criada' : 'Criar missão'}
                    size="sm"
                    variant={done ? 'ghost' : 'secondary'}
                    icon={done ? <Check size={13} color={colors.textMuted} /> : undefined}
                    disabled={done}
                    onPress={() => makeMission(suggestion, index)}
                  />
                </View>
              </View>
            );
          })}

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {remainingToCreate > 0 ? (
              <Button
                label="Criar todas como missões"
                size="sm"
                variant="primary"
                icon={<ListChecks size={14} color="#000000" strokeWidth={1.8} />}
                onPress={makeAllMissions}
              />
            ) : null}
            <Button label="Ver missões" size="sm" variant="secondary" onPress={() => router.push('/missions')} />
            <Button label="Salvar como anotação" size="sm" variant="ghost" onPress={makeNote} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
