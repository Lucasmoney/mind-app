import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { AiFailure, ChatAnswer, Transcript } from '@mind/core';
import { formatTimestamp } from '@mind/core';
import { colors } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Field } from '@/components/ui/Field';
import { Text } from '@/components/ui/Text';
import { aiExplain } from './service';
import { terms } from '@mind/core';
import { AiErrorNotice } from './AiErrorNotice';

const STYLES = [
  { id: 'simple', label: 'Simples' },
  { id: 'examples', label: 'Exemplos' },
  { id: 'analogy', label: 'Analogia' },
  { id: 'how_it_works', label: 'Como funciona' },
  { id: 'step_by_step', label: 'Passo a passo' },
  { id: 'compare', label: 'Comparar' },
] as const;

interface Props {
  transcript: Transcript;
}

export function ExplainPanel({ transcript }: Props) {
  const [concept, setConcept] = useState('');
  const [style, setStyle] = useState<(typeof STYLES)[number]['id']>('simple');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatAnswer | null>(null);
  const [error, setError] = useState<AiFailure | null>(null);

  const suggestions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const segment of transcript.segments) {
      for (const term of terms(segment.text)) counts.set(term, (counts.get(term) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([term]) => term);
  }, [transcript]);

  const run = async () => {
    if (!concept.trim()) return;
    setLoading(true);
    setError(null);
    const outcome = await aiExplain(transcript, concept.trim(), style);
    setLoading(false);
    if (outcome.ok) setResult(outcome.value);
    else setError(outcome.error);
  };

  return (
    <View style={{ gap: 14 }}>
      <Text variant="small" color={colors.textMuted}>
        Escolha um conceito do vídeo e peça outra explicação. O Mind AI responde apenas com o que está na transcrição.
      </Text>
      <Field
        value={concept}
        onChangeText={setConcept}
        placeholder="Conceito (ex.: recuperação ativa)"
        onSubmitEditing={() => void run()}
        returnKeyType="search"
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {suggestions.map((suggestion) => (
          <Chip key={suggestion} label={suggestion} selected={concept === suggestion} onPress={() => setConcept(suggestion)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {STYLES.map((item) => (
          <Chip key={item.id} label={item.label} selected={style === item.id} onPress={() => setStyle(item.id)} />
        ))}
      </View>
      <Button label={loading ? 'Explicando…' : 'Explicar'} onPress={() => void run()} disabled={!concept.trim() || loading} />

      {error ? <AiErrorNotice error={error} /> : null}

      {result ? (
        <View style={{ gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14, backgroundColor: colors.surface }}>
          <Text variant="small">{result.answer}</Text>
          {result.references.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {result.references.map((reference) => (
                <View key={`${reference.seconds}-${reference.label}`} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text variant="caption" color={colors.textMuted}>
                    {formatTimestamp(reference.seconds)} · {reference.label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
