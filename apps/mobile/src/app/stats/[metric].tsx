import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import { KNOWLEDGE_TREE } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { useLibraryStore } from '@/state/library';
import { useEconomyStore } from '@/state/economy';
import { useVideoResolver } from '@/features/content/useVideo';
import { DEMO_QUIZZES } from '@/data/demo/catalog';
import { formatDuration, relativeDate, shortDate } from '@/lib/format';

type MetricKey = 'studied' | 'summaries' | 'mindmaps' | 'notes' | 'quizzes' | 'applications';

const METRIC_META: Record<
  MetricKey,
  { title: string; emptyTitle: string; emptyDescription: string }
> = {
  studied: {
    title: 'Conteúdos estudados',
    emptyTitle: 'Nenhum conteúdo estudado',
    emptyDescription: 'Quando você assistir a um vídeo ou aula, o progresso aparece aqui.',
  },
  summaries: {
    title: 'Resumos criados',
    emptyTitle: 'Nenhum resumo criado',
    emptyDescription: 'Gere resumos a partir de um vídeo para revisar ideias centrais.',
  },
  mindmaps: {
    title: 'Mapas mentais',
    emptyTitle: 'Nenhum mapa mental',
    emptyDescription: 'Crie mapas mentais para conectar conceitos e relações.',
  },
  notes: {
    title: 'Anotações',
    emptyTitle: 'Nenhuma anotação',
    emptyDescription: 'Escreva com suas próprias palavras para consolidar o que estudou.',
  },
  quizzes: {
    title: 'Quizzes',
    emptyTitle: 'Nenhum quiz realizado',
    emptyDescription: 'Responda a quizzes após estudar para testar sua compreensão.',
  },
  applications: {
    title: 'Aplicações práticas',
    emptyTitle: 'Nenhuma aplicação registrada',
    emptyDescription: 'Registre como aplicou o conhecimento na vida real.',
  },
};

const SUMMARY_MODE_LABEL: Record<string, string> = {
  short: 'Curto',
  detailed: 'Detalhado',
  beginner: 'Iniciante',
  deep: 'Profundo',
};

function formatForegroundTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe === 0) return '0m';
  if (safe < 60) return `${safe}s`;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export default function MetricDetailScreen() {
  const { metric } = useLocalSearchParams<{ metric: string }>();
  const router = useRouter();
  const resolveVideo = useVideoResolver();

  const progress = useLibraryStore((state) => state.progress);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const notes = useLibraryStore((state) => state.notes);
  const quizzes = useLibraryStore((state) => state.quizzes);
  const attempts = useLibraryStore((state) => state.attempts);
  const applications = useEconomyStore((state) => state.applications);
  const customBranches = useEconomyStore((state) => state.customBranches);

  const metricKey: MetricKey | null =
    metric === 'studied' ||
    metric === 'summaries' ||
    metric === 'mindmaps' ||
    metric === 'notes' ||
    metric === 'quizzes' ||
    metric === 'applications'
      ? metric
      : null;

  const studiedList = useMemo(
    () => Object.values(progress).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [progress],
  );

  const summariesList = useMemo(
    () => [...summaries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [summaries],
  );

  const mindmapsList = useMemo(
    () =>
      [...mindmaps].sort((a, b) =>
        (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt),
      ),
    [mindmaps],
  );

  const notesList = useMemo(
    () =>
      [...notes].sort((a, b) =>
        (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt),
      ),
    [notes],
  );

  const attemptsList = useMemo(
    () => [...attempts].sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [attempts],
  );

  const applicationsList = useMemo(
    () =>
      [...applications].sort((a, b) =>
        (b.date || b.createdAt).localeCompare(a.date || a.createdAt),
      ),
    [applications],
  );

  const quizSummary = useMemo(() => {
    if (attemptsList.length === 0) return null;
    let totalScore = 0;
    let totalMax = 0;
    for (const attempt of attemptsList) {
      totalScore += attempt.score;
      totalMax += attempt.maxScore;
    }
    const averagePct = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
    return { count: attemptsList.length, totalScore, totalMax, averagePct };
  }, [attemptsList]);

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of KNOWLEDGE_TREE) map.set(b.id, b.label);
    for (const b of customBranches) map.set(b.id, b.label);
    return map;
  }, [customBranches]);

  if (!metricKey) {
    return (
      <Screen>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <EmptyState
          title="Métrica não encontrada"
          description="Volte para a aba Progresso para escolher uma estatística."
        />
      </Screen>
    );
  }

  const meta = METRIC_META[metricKey];
  const totalCount = {
    studied: studiedList.length,
    summaries: summariesList.length,
    mindmaps: mindmapsList.length,
    notes: notesList.length,
    quizzes: attemptsList.length,
    applications: applicationsList.length,
  }[metricKey];

  const quizLookup = new Map<string, { title: string; videoId?: string }>();
  for (const q of Object.values(DEMO_QUIZZES)) {
    quizLookup.set(q.id, { title: q.title, videoId: q.videoId });
  }
  for (const q of quizzes) {
    quizLookup.set(q.id, { title: q.title, videoId: q.videoId });
  }

  return (
    <Screen>
      {/* Header */}
      <View style={styles.topBar}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Pressable
          onPress={() => router.push('/analytics' as never)}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text variant="caption" color={colors.textSecondary}>
            Análise →
          </Text>
        </Pressable>
      </View>

      <View style={{ marginTop: space.sm, gap: 4 }}>
        <Text variant="micro" color={colors.textMuted}>
          ESTATÍSTICAS · TOTAL REAL
        </Text>
        <View style={styles.titleRow}>
          <Text variant="title" style={{ flex: 1 }}>
            {meta.title}
          </Text>
          <Text variant="title" color={colors.textSecondary} style={styles.tabular}>
            {totalCount}
          </Text>
        </View>
      </View>

      {metricKey === 'applications' ? (
        <View style={{ marginTop: space.lg }}>
          <Button
            label="Registrar nova aplicação"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/applications' as never)}
          />
        </View>
      ) : null}

      {metricKey === 'quizzes' && quizSummary ? (
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text variant="heading" style={styles.tabular}>
              {quizSummary.averagePct}%
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              Precisão média
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text variant="heading" style={styles.tabular}>
              {quizSummary.totalScore}/{quizSummary.totalMax}
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              Acertos totais
            </Text>
          </View>
        </View>
      ) : null}

      {totalCount === 0 ? (
        <EmptyState
          title={meta.emptyTitle}
          description={meta.emptyDescription}
          action={
            metricKey === 'applications' ? (
              <Button
                label="Registrar aplicação"
                size="sm"
                onPress={() => router.push('/applications' as never)}
              />
            ) : undefined
          }
        />
      ) : (
        <View style={styles.list}>
          {metricKey === 'studied'
            ? studiedList.map((item) => {
                const video = resolveVideo(item.videoId);
                const completionPct = Math.min(
                  100,
                  Math.round((item.positionSeconds / Math.max(1, item.durationSeconds)) * 100),
                );
                return (
                  <Pressable
                    key={item.videoId}
                    onPress={() =>
                      router.push({ pathname: '/player/[id]', params: { id: item.videoId } })
                    }
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={2}>
                        {video?.title ?? item.videoId}
                      </Text>
                      <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                        {completionPct}% · Tempo ativo {formatForegroundTime(item.foregroundSeconds)} ·{' '}
                        {formatDuration(item.durationSeconds)} · {relativeDate(item.updatedAt)}
                      </Text>
                    </View>
                    <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                  </Pressable>
                );
              })
            : null}

          {metricKey === 'summaries'
            ? summariesList.map((summary) => {
                const video = resolveVideo(summary.videoId);
                return (
                  <Pressable
                    key={summary.id}
                    onPress={() =>
                      router.push({
                        pathname: '/ai/[videoId]',
                        params: { videoId: summary.videoId, tab: 'summary' },
                      })
                    }
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text variant="micro" color={colors.textMuted}>
                        {(SUMMARY_MODE_LABEL[summary.mode] ?? summary.mode).toUpperCase()} ·{' '}
                        {shortDate(summary.createdAt)}
                      </Text>
                      <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                        {video?.title ?? summary.videoId}
                      </Text>
                      <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                        {summary.content.centralIdea}
                      </Text>
                    </View>
                    <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                  </Pressable>
                );
              })
            : null}

          {metricKey === 'mindmaps'
            ? mindmapsList.map((map) => (
                <Pressable
                  key={map.id}
                  onPress={() =>
                    router.push({ pathname: '/mindmap/[id]', params: { id: map.id } })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                      {map.title}
                    </Text>
                    <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                      {map.nodes.length} nós · {map.source === 'ai' ? 'IA' : 'Manual'} ·{' '}
                      {shortDate(map.updatedAt || map.createdAt)}
                    </Text>
                  </View>
                  <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                </Pressable>
              ))
            : null}

          {metricKey === 'notes'
            ? notesList.map((note) => (
                <Pressable
                  key={note.id}
                  onPress={() =>
                    router.push({ pathname: '/note/[id]', params: { id: note.id } })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                      {note.title}
                    </Text>
                    {note.body.trim() ? (
                      <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                        {note.body.trim()}
                      </Text>
                    ) : null}
                    <Text variant="caption" color={colors.textMuted}>
                      {note.tags.length > 0 ? `${note.tags.slice(0, 3).join(' · ')} · ` : ''}
                      {shortDate(note.updatedAt || note.createdAt)}
                    </Text>
                  </View>
                  <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                </Pressable>
              ))
            : null}

          {metricKey === 'quizzes'
            ? attemptsList.map((attempt) => {
                const quiz = quizLookup.get(attempt.quizId);
                const accuracy =
                  attempt.maxScore > 0
                    ? Math.round((attempt.score / attempt.maxScore) * 100)
                    : 0;
                return (
                  <Pressable
                    key={attempt.id}
                    disabled={!quiz?.videoId}
                    onPress={() => {
                      if (quiz?.videoId) {
                        router.push({
                          pathname: '/quiz/[videoId]',
                          params: { videoId: quiz.videoId },
                        });
                      }
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.row,
                      { opacity: pressed && quiz?.videoId ? 0.7 : 1 },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                        {quiz?.title ?? 'Quiz realizado'}
                      </Text>
                      <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                        {attempt.score}/{attempt.maxScore} ({accuracy}%) ·{' '}
                        {shortDate(attempt.completedAt)}
                      </Text>
                    </View>
                    {quiz?.videoId ? (
                      <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                    ) : null}
                  </Pressable>
                );
              })
            : null}

          {metricKey === 'applications'
            ? applicationsList.map((app) => (
                <Pressable
                  key={app.id}
                  onPress={() => router.push('/applications' as never)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text variant="micro" color={colors.textMuted}>
                      {(categoryLabels.get(app.categoryId) ?? app.categoryId).toUpperCase()} ·{' '}
                      {shortDate(app.date || app.createdAt)}
                    </Text>
                    <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                      {app.title}
                    </Text>
                    <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                      {app.result || app.description}
                    </Text>
                  </View>
                  <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                </Pressable>
              ))
            : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryCard: {
    flexDirection: 'row',
    marginTop: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: space.lg,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  list: {
    marginTop: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
