import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { AiFailure, ApplyTodayPlan, Transcript } from '@mind/core';
import { Check, Clock } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { aiApplyToday } from './service';
import { AiErrorNotice } from './AiErrorNotice';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

interface Props {
  videoId: string;
  categoryId?: string;
  transcript: Transcript;
}

export function ApplyPanel({ videoId, categoryId, transcript }: Props) {
  const router = useRouter();
  const [plan, setPlan] = useState<ApplyTodayPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AiFailure | null>(null);
  const [created, setCreated] = useState<string[]>([]);
  const createMission = useEconomyStore((state) => state.createMissionFromSuggestion);
  const addNote = useLibraryStore((state) => state.addNote);
  const showToast = useUiStore((state) => state.showToast);

  const generate = async () => {
    setLoading(true);
    setError(null);
    const outcome = await aiApplyToday(transcript);
    setLoading(false);
    if (outcome.ok) setPlan(outcome.value);
    else setError(outcome.error);
  };

  const makeMission = (suggestion: ApplyTodayPlan['suggestions'][number]) => {
    const mission = createMission({
      title: suggestion.title,
      description: suggestion.detail,
      minutes: suggestion.minutes,
      videoId,
      ...(categoryId ? { categoryId } : {}),
    });
    setCreated((current) => [...current, mission.id]);
    showToast('Missão criada. Você decide quando fazer.');
  };

  const makeNote = () => {
    if (!plan) return;
    addNote({
      videoId,
      title: 'Aplicar hoje',
      body: plan.suggestions.map((suggestion, index) => `${index + 1}. ${suggestion.title}\n${suggestion.detail} (${suggestion.minutes} min)`).join('\n\n'),
      tags: ['aplicar', 'mind-ai'],
    });
    showToast('Plano salvo como anotação.');
  };

  return (
    <View style={{ gap: 16 }}>
      <Text variant="small" color={colors.textMuted}>
        Pequenas ações reais a partir do vídeo. Elas viram missões suas: você escolhe o ritmo, nada é cobrado.
      </Text>

      <Button label={loading ? 'Buscando ações…' : plan ? 'Gerar novas ações' : 'Como posso usar isso hoje?'} onPress={() => void generate()} disabled={loading} />

      {error ? <AiErrorNotice error={error} /> : null}

      {plan ? (
        <View style={{ gap: 12 }}>
          <Text variant="subheading">{plan.headline}</Text>
          {plan.suggestions.map((suggestion, index) => {
            const done = created.length > index;
            return (
              <View
                key={`${suggestion.title}-${index}`}
                style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14, gap: 8, backgroundColor: colors.surface }}
              >
                <Text variant="bodyStrong">{suggestion.title}</Text>
                <Text variant="small" color={colors.textMuted}>{suggestion.detail}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Clock size={12} color={colors.textMuted} strokeWidth={1.5} />
                  <Text variant="caption" color={colors.textMuted}>{suggestion.minutes} min</Text>
                </View>
                <Button
                  label={done ? 'Missão criada' : 'Criar missão'}
                  size="sm"
                  variant={done ? 'ghost' : 'secondary'}
                  icon={done ? <Check size={13} color={colors.textMuted} /> : undefined}
                  disabled={done}
                  onPress={() => makeMission(suggestion)}
                />
              </View>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button label="Ver missões" size="sm" variant="secondary" onPress={() => router.push('/missions')} />
            <Button label="Salvar como anotação" size="sm" variant="ghost" onPress={makeNote} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
