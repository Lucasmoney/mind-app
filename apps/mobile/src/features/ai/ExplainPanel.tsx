import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import type { AiFailure, ChatAnswer, Transcript } from '@mind/core';
import { formatTimestamp } from '@mind/core';
import { colors } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Field } from '@/components/ui/Field';
import { Text } from '@/components/ui/Text';
import { aiExplain, type AiVideoContext } from './service';
import { terms } from '@mind/core';
import { AiErrorNotice } from './AiErrorNotice';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

const STYLES = [
  { id: 'simple', label: 'Simples' },
  { id: 'examples', label: 'Exemplos' },
  { id: 'analogy', label: 'Analogia' },
  { id: 'how_it_works', label: 'Como funciona' },
  { id: 'step_by_step', label: 'Passo a passo' },
  { id: 'compare', label: 'Comparar' },
] as const;

interface Props {
  videoId?: string;
  categoryId?: string;
  transcript: Transcript | null;
  video?: AiVideoContext;
  autoRun?: boolean;
}

export function ExplainPanel({ videoId, categoryId, transcript, video, autoRun }: Props) {
  const [concept, setConcept] = useState('');
  const [style, setStyle] = useState<(typeof STYLES)[number]['id']>('simple');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatAnswer | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<AiFailure | null>(null);
  const autoRanRef = useRef(false);
  const addNote = useLibraryStore((state) => state.addNote);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);

  const suggestions = useMemo(() => {
    const counts = new Map<string, number>();
    if (transcript) {
      for (const segment of transcript.segments) {
        for (const term of terms(segment.text)) counts.set(term, (counts.get(term) ?? 0) + 1);
      }
    } else if (video) {
      for (const term of terms(`${video.title} ${video.description}`)) {
        counts.set(term, (counts.get(term) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([term]) => term);
  }, [transcript, video]);

  const run = async (overrideConcept?: string) => {
    const targetConcept = (overrideConcept ?? concept).trim();
    if (!targetConcept) return;
    if (overrideConcept !== undefined) setConcept(targetConcept);
    setLoading(true);
    setError(null);
    const outcome = await aiExplain(transcript, targetConcept, style, videoId ?? video?.id, video);
    setLoading(false);
    if (outcome.ok) {
      setResult(outcome.value);
      setNotice(outcome.grounding === 'metadata_only' || outcome.mode === 'local_extractive' ? outcome.notice : null);
    } else {
      setError(outcome.error);
    }
  };

  useEffect(() => {
    if (autoRun && !autoRanRef.current) {
      autoRanRef.current = true;
      const initialConcept = concept.trim() || suggestions[0] || video?.title?.trim() || '';
      if (initialConcept) {
        void run(initialConcept);
      }
    }
  }, [autoRun]);

  const saveAsNote = () => {
    if (!result) return;
    const note = addNote({
      ...(videoId ?? video?.id ? { videoId: videoId ?? video?.id } : {}),
      title: `Explicação: ${concept.trim() || video?.title || 'Conceito'}`,
      body: result.answer,
      tags: ['explicacao', 'mind-ai'],
    });
    const reward = award({
      activity: 'note',
      contentId: note.id,
      ...(categoryId ? { categoryId } : {}),
    });
    if (reward.ok && reward.granted) {
      showToast(`Anotação salva: +${reward.granted.xp} XP · +${reward.granted.coins} moedas`, 'reward');
    } else {
      showToast('Explicação salva como anotação.');
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <Text variant="small" color={colors.textMuted}>
        {transcript
          ? 'Escolha um conceito do vídeo e peça outra explicação. O Mind AI responde apenas com o que está na transcrição.'
          : 'Sem transcrição, a explicação se limita ao que aparece no título e na descrição públicos.'}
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
          {notice ? <Text variant="caption" color={colors.textMuted}>{notice}</Text> : null}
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
          <Button label="Salvar como anotação" size="sm" variant="secondary" onPress={saveAsNote} />
        </View>
      ) : null}
    </View>
  );
}
