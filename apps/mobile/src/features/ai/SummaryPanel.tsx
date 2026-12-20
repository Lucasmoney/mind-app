import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { AiFailure, SummaryContent, SummaryMode, Transcript } from '@mind/core';
import { formatTimestamp } from '@mind/core';
import { colors, fonts } from '@/design/tokens';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { aiSummary, type AiSuccess, type AiVideoContext } from './service';
import { AiErrorNotice, PanelSection } from './AiErrorNotice';
import { AiModelBadge } from './AiModelBadge';
import { SUMMARY_MODE_LABELS, summaryAsText } from './copy';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { uid } from '@/lib/format';

const MODES: SummaryMode[] = ['short', 'detailed', 'beginner', 'deep'];

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((item, index) => (
        <View key={`${index}-${item.slice(0, 12)}`} style={{ flexDirection: 'row', gap: 8 }}>
          <Text variant="small" color={colors.textMuted}>•</Text>
          <Text variant="small" color="#D4D4D4" style={{ flex: 1, lineHeight: 20 }}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function NumberedPoints({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 10 }}>
      {items.map((item, index) => (
        <View
          key={`${index}-${item.slice(0, 12)}`}
          style={{
            flexDirection: 'row',
            gap: 12,
            alignItems: 'flex-start',
            backgroundColor: '#0E0E0E',
            borderWidth: 1,
            borderColor: '#1E1E1E',
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 10,
          }}
        >
          <Text
            style={{
              fontFamily: fonts.medium,
              fontSize: 11,
              lineHeight: 20,
              color: '#7A7A7A',
              minWidth: 20,
            }}
          >
            {String(index + 1).padStart(2, '0')}
          </Text>
          <Text variant="small" color="#D4D4D4" style={{ flex: 1, lineHeight: 20 }}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

function LocalBadge({ notice }: { notice: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textMuted, marginTop: 6 }} />
      <Text variant="caption" color={colors.textMuted} style={{ flex: 1, lineHeight: 18 }}>
        {notice}
      </Text>
    </View>
  );
}

interface Props {
  videoId: string;
  categoryId?: string;
  /** Null means metadata-only analysis (title/description), never a fake summary. */
  transcript: Transcript | null;
  video?: AiVideoContext;
  autoRun?: boolean;
}

export function SummaryPanel({ videoId, categoryId, transcript, video, autoRun }: Props) {
  const [mode, setMode] = useState<SummaryMode>('detailed');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiSuccess<SummaryContent> | null>(null);
  const [error, setError] = useState<AiFailure | null>(null);
  const [saved, setSaved] = useState(false);
  const autoRanRef = useRef(false);
  const addSummary = useLibraryStore((state) => state.addSummary);
  const addNote = useLibraryStore((state) => state.addNote);
  const award = useEconomyStore((state) => state.award);
  const showToast = useUiStore((state) => state.showToast);

  const generate = async () => {
    setLoading(true);
    setError(null);
    setSaved(false);
    const outcome = await aiSummary(transcript, mode, videoId, video);
    setLoading(false);
    if (outcome.ok) setResult(outcome);
    else {
      setResult(null);
      setError(outcome.error);
    }
  };

  useEffect(() => {
    if (autoRun && !autoRanRef.current) {
      autoRanRef.current = true;
      void generate();
    }
  }, [autoRun]);

  const save = () => {
    if (!result) return;
    addSummary({
      id: uid('summary'),
      videoId,
      mode,
      content: result.value,
      createdAt: new Date().toISOString(),
      provider: result.provider ?? (result.mode === 'api' ? 'mind-ai' : 'local-extractive'),
      model: result.model ?? (result.mode === 'api' ? 'server-configured' : 'extractive-v1'),
      basedOnTranscript: Boolean(transcript),
      transcriptSource: transcript?.source ?? 'unavailable',
    });
    setSaved(true);
    showToast('Resumo salvo na biblioteca.');
  };

  const saveAsNote = () => {
    if (!result) return;
    const note = addNote({
      videoId,
      title: `Resumo (${SUMMARY_MODE_LABELS[mode]}): ${video?.title ?? videoId}`,
      body: summaryAsText(result.value),
      tags: ['resumo', 'mind-ai'],
    });
    const reward = award({
      activity: 'note',
      contentId: note.id,
      ...(categoryId ? { categoryId } : {}),
    });
    if (reward.ok && reward.granted) {
      showToast(`Anotação salva: +${reward.granted.xp} XP · +${reward.granted.coins} moedas`, 'reward');
    } else {
      showToast('Resumo salvo como anotação.');
    }
  };

  const overviewParagraphs = result
    ? result.value.overview
        .replace(/\r\n/g, '\n')
        .split(/\n{2,}|\n/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {MODES.map((item) => (
          <Chip key={item} label={SUMMARY_MODE_LABELS[item] ?? item} selected={mode === item} onPress={() => setMode(item)} />
        ))}
      </View>

      <Button label={loading ? 'Gerando…' : result ? 'Gerar novamente' : 'Gerar resumo'} onPress={() => void generate()} disabled={loading} />

      {error ? <AiErrorNotice error={error} /> : null}

      {result ? (
        <View style={{ gap: 20, marginTop: 4 }}>
          <View style={{ gap: 8 }}>
            <AiModelBadge
              mode={result.mode}
              provider={result.provider}
              model={result.model}
              offlineLabel="Modo local · conecte o servidor em Configurações"
            />
            {result.mode === 'local_extractive' || result.grounding === 'metadata_only' ? (
              <LocalBadge notice={result.notice} />
            ) : null}
          </View>

          <PanelSection title="Ideia central">
            <Text variant="subheading" color="#FFFFFF" style={{ lineHeight: 24 }}>
              {result.value.centralIdea}
            </Text>
          </PanelSection>

          <PanelSection title="Resumo">
            <View style={{ gap: 10 }}>
              {overviewParagraphs.map((paragraph, index) => (
                <Text key={`overview-${index}`} variant="small" color="#D4D4D4" style={{ lineHeight: 21 }}>
                  {paragraph}
                </Text>
              ))}
            </View>
          </PanelSection>

          {result.value.keyPoints.length ? (
            <PanelSection title="Pontos-chave">
              <NumberedPoints items={result.value.keyPoints} />
            </PanelSection>
          ) : null}

          {result.value.concepts.length ? (
            <PanelSection title="Conceitos">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {result.value.concepts.map((concept) => (
                  <View
                    key={concept}
                    style={{
                      borderWidth: 1,
                      borderColor: '#262626',
                      backgroundColor: '#111111',
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                    }}
                  >
                    <Text variant="caption" color="#D4D4D4">{concept}</Text>
                  </View>
                ))}
              </View>
            </PanelSection>
          ) : null}

          {result.value.arguments.length ? (
            <PanelSection title="Argumentos">
              <Bullets items={result.value.arguments} />
            </PanelSection>
          ) : null}

          {result.value.examples.length ? (
            <PanelSection title="Exemplos">
              <Bullets items={result.value.examples} />
            </PanelSection>
          ) : null}

          {result.value.conclusion ? (
            <PanelSection title="Conclusão">
              <Text variant="small" color="#D4D4D4" style={{ lineHeight: 21 }}>
                {result.value.conclusion}
              </Text>
            </PanelSection>
          ) : null}

          {result.value.timestamps.length ? (
            <PanelSection title="Momentos">
              <View style={{ gap: 8 }}>
                {result.value.timestamps.map((timestamp) => (
                  <View key={`${timestamp.seconds}-${timestamp.label}`} style={{ flexDirection: 'row', gap: 10 }}>
                    <Text variant="caption" color={colors.textSecondary} style={{ width: 42 }}>{formatTimestamp(timestamp.seconds)}</Text>
                    <Text variant="caption" color="#B3B3B3" style={{ flex: 1, lineHeight: 18 }}>{timestamp.label}</Text>
                  </View>
                ))}
              </View>
            </PanelSection>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button label={saved ? 'Salvo' : 'Salvar resumo'} size="sm" variant={saved ? 'secondary' : 'primary'} onPress={save} disabled={saved} />
            <Button label="Salvar como anotação" size="sm" variant="secondary" onPress={saveAsNote} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
