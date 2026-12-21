import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import {
  KNOWLEDGE_TREE,
  computeAllKnowledgeLevels,
  levelLabel,
} from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Segmented } from '@/components/ui/Segmented';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { MinimalBarChart, MinimalSparkline } from '@/components/content/EvolutionChart';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useVideoResolver } from '@/features/content/useVideo';
import { shortDate } from '@/lib/format';

type Period = 'weekly' | 'monthly';

const PERIOD_OPTIONS = [
  { id: 'weekly', label: 'Semanal' },
  { id: 'monthly', label: 'Mensal' },
];

const WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const RELATED_CATALOG_IDS: Record<string, string[]> = {
  philosophy: ['philosophy'],
  science: ['science', 'astronomy'],
  psychology: ['psychology', 'personal-development', 'education'],
  history: ['history', 'documentaries'],
  technology: ['technology', 'ai', 'programming'],
  communication: ['communication', 'speaking'],
  creativity: ['creativity', 'design', 'video-editing', 'animation'],
  finance: ['finance', 'economics', 'business'],
  literature: ['literature'],
  health: ['health'],
  culture: ['culture', 'geopolitics', 'documentaries'],
};

const LEDGER_SOURCE_LABEL: Record<string, string> = {
  note: 'Anotação',
  mindmap: 'Mapa mental',
  quiz: 'Quiz',
  apply: 'Aplicação prática',
  project: 'Projeto',
  mission: 'Missão',
};

function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatStudyTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${safe}s`;
}

export default function AnalyticsScreen() {
  const router = useRouter();
  const resolveVideo = useVideoResolver();
  const [period, setPeriod] = useState<Period>('weekly');

  const ledger = useEconomyStore((state) => state.ledger);
  const evidence = useEconomyStore((state) => state.evidence);
  const applications = useEconomyStore((state) => state.applications);
  const customBranches = useEconomyStore((state) => state.customBranches);

  const progress = useLibraryStore((state) => state.progress);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const notes = useLibraryStore((state) => state.notes);
  const attempts = useLibraryStore((state) => state.attempts);

  const xpPeriod = useMemo(() => {
    const now = new Date();
    const xpEntries = ledger.filter((entry) => entry.currency === 'xp' && entry.amount > 0);

    if (period === 'weekly') {
      const buckets: { key: string; label: string; value: number }[] = [];
      for (let offset = 6; offset >= 0; offset -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
        buckets.push({
          key: localDayKey(d),
          label: WEEKDAYS_PT[d.getDay()] ?? '',
          value: 0,
        });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      for (const entry of xpEntries) {
        const dt = new Date(entry.createdAt);
        if (Number.isNaN(dt.getTime())) continue;
        const target = map.get(localDayKey(dt));
        if (target) target.value += entry.amount;
      }
      const total = buckets.reduce((acc, item) => acc + item.value, 0);
      return {
        data: buckets.map(({ label, value }) => ({ label, value })),
        total,
      };
    }

    // Monthly: 4 rolling 7-day blocks (covering last 28–30 days cleanly)
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const weeks = [0, 0, 0, 0];
    const startWindow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 29,
      0,
      0,
      0,
      0,
    ).getTime();

    for (const entry of xpEntries) {
      const ts = new Date(entry.createdAt).getTime();
      if (Number.isNaN(ts) || ts < startWindow || ts > todayEnd.getTime()) continue;
      const daysAgo = Math.floor((todayEnd.getTime() - ts) / 86_400_000);
      const bucketIdx = Math.max(0, Math.min(3, 3 - Math.floor(daysAgo / 7.5)));
      weeks[bucketIdx] = (weeks[bucketIdx] ?? 0) + entry.amount;
    }

    const data = [
      { label: 'Sem 1', value: weeks[0] ?? 0 },
      { label: 'Sem 2', value: weeks[1] ?? 0 },
      { label: 'Sem 3', value: weeks[2] ?? 0 },
      { label: 'Atual', value: weeks[3] ?? 0 },
    ];
    return {
      data,
      total: data.reduce((acc, item) => acc + item.value, 0),
    };
  }, [ledger, period]);

  const studyTimeStats = useMemo(() => {
    const entries = Object.values(progress);
    const totalSeconds = entries.reduce(
      (sum, item) => sum + Math.max(0, item.foregroundSeconds || 0),
      0,
    );
    const completedCount = entries.filter((item) => item.completed).length;
    return {
      totalSeconds,
      studiedCount: entries.length,
      completedCount,
    };
  }, [progress]);

  const categoryInsights = useMemo(() => {
    const nowIso = new Date().toISOString();
    const levels = computeAllKnowledgeLevels(evidence, customBranches, nowIso);
    const levelMap = new Map(levels.map((item) => [item.categoryId, item]));

    const studiedIds = Object.keys(progress);
    const allBranches = [...KNOWLEDGE_TREE, ...customBranches];
    const seen = new Set<string>();

    const ranked = allBranches
      .filter((branch) => {
        if (seen.has(branch.id)) return false;
        seen.add(branch.id);
        return true;
      })
      .map((branch) => {
        const info = levelMap.get(branch.id);
        const acceptedCats = new Set(RELATED_CATALOG_IDS[branch.id] ?? [branch.id]);
        const studiedVideos = studiedIds.filter((vid) => {
          const video = resolveVideo(vid);
          return video ? video.categoryIds.some((cat) => acceptedCats.has(cat)) : false;
        }).length;
        const pts = info?.evidencePoints ?? 0;
        return {
          id: branch.id,
          label: branch.label,
          level: info?.level ?? 1,
          evidencePoints: pts,
          studiedVideos,
          activityScore: pts + studiedVideos,
        };
      });

    const mostActive = [...ranked]
      .filter((item) => item.activityScore > 0)
      .sort((a, b) => b.activityScore - a.activityScore)
      .slice(0, 3);

    const activeIds = new Set(mostActive.map((item) => item.id));
    const leastExplored = [...ranked]
      .filter((item) => !activeIds.has(item.id))
      .sort((a, b) => a.activityScore - b.activityScore)
      .slice(0, 3);

    return { mostActive, leastExplored };
  }, [customBranches, evidence, progress, resolveVideo]);

  const quizStats = useMemo(() => {
    if (attempts.length === 0) {
      return { values: [] as number[], labels: [] as string[], average: 0, count: 0 };
    }
    const ordered = [...attempts].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const values = ordered.map((attempt) =>
      attempt.maxScore > 0 ? Math.round((attempt.score / attempt.maxScore) * 100) : 0,
    );
    const labels = ordered.map((attempt) => shortDate(attempt.completedAt));
    const average = Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
    return { values, labels, average, count: ordered.length };
  }, [attempts]);

  const branchLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of KNOWLEDGE_TREE) map.set(b.id, b.label);
    for (const b of customBranches) map.set(b.id, b.label);
    return map;
  }, [customBranches]);

  const recentActivities = useMemo(() => {
    const items: { id: string; tag: string; title: string; detail: string; date: string }[] = [];
    const seenSourceIds = new Set<string>();

    for (const app of applications) {
      seenSourceIds.add(app.id);
      items.push({
        id: `act-app-${app.id}`,
        tag: 'Aplicação',
        title: app.title,
        detail: branchLabelMap.get(app.categoryId) ?? app.categoryId,
        date: app.date || app.createdAt,
      });
    }

    for (const note of notes) {
      seenSourceIds.add(note.id);
      if (note.videoId) seenSourceIds.add(note.videoId);
      items.push({
        id: `act-note-${note.id}`,
        tag: 'Anotação',
        title: note.title,
        detail: note.tags.slice(0, 2).join(' · ') || 'Nota de estudo',
        date: note.updatedAt || note.createdAt,
      });
    }

    for (const map of mindmaps) {
      seenSourceIds.add(map.id);
      if (map.videoId) seenSourceIds.add(map.videoId);
      items.push({
        id: `act-map-${map.id}`,
        tag: 'Mapa mental',
        title: map.title,
        detail: `${map.nodes.length} nós`,
        date: map.updatedAt || map.createdAt,
      });
    }

    for (const attempt of attempts) {
      seenSourceIds.add(attempt.id);
      const pct =
        attempt.maxScore > 0 ? Math.round((attempt.score / attempt.maxScore) * 100) : 0;
      items.push({
        id: `act-quiz-${attempt.id}`,
        tag: 'Quiz',
        title: `Quiz concluído · ${attempt.score}/${attempt.maxScore}`,
        detail: `${pct}% de acerto`,
        date: attempt.completedAt,
      });
    }

    for (const entry of ledger) {
      if (entry.currency !== 'xp' || entry.amount <= 0) continue;
      if (seenSourceIds.has(entry.sourceId)) continue;
      items.push({
        id: `act-xp-${entry.id}`,
        tag: LEDGER_SOURCE_LABEL[entry.source] ?? 'Atividade',
        title: `+${entry.amount} XP`,
        detail: 'Registro de aprendizado',
        date: entry.createdAt,
      });
    }

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  }, [applications, attempts, branchLabelMap, ledger, mindmaps, notes]);

  return (
    <Screen>
      {/* Header */}
      <View style={styles.topBar}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="caption" color={colors.textMuted}>
          Análise
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ marginTop: space.sm, gap: 12 }}>
        <Text variant="title">Análise de evolução</Text>
        <Segmented
          options={PERIOD_OPTIONS}
          value={period}
          onChange={(id) => setPeriod(id as Period)}
        />
      </View>

      {/* 1. XP Evolution */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            EVOLUÇÃO NO PERÍODO
          </Text>
          <Text variant="caption" color={colors.textSecondary} style={styles.tabular}>
            {xpPeriod.total} XP ({period === 'weekly' ? '7 dias' : '30 dias'})
          </Text>
        </View>
        <View style={styles.card}>
          <MinimalBarChart
            data={xpPeriod.data}
            unit="XP"
            emptyLabel="Sem ganho de XP registrado neste período."
          />
        </View>
      </View>

      {/* 2. Study Time */}
      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          TEMPO DEDICADO AO ESTUDO
        </Text>
        <View style={styles.card}>
          {studyTimeStats.totalSeconds > 0 ? (
            <View style={styles.studyTimeRow}>
              <View style={{ gap: 2 }}>
                <Text variant="title" style={styles.tabular}>
                  {formatStudyTime(studyTimeStats.totalSeconds)}
                </Text>
                <Text variant="caption" color={colors.textMuted}>
                  Tempo ativo em primeiro plano
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text variant="bodyStrong" style={styles.tabular}>
                  {studyTimeStats.studiedCount}
                </Text>
                <Text variant="caption" color={colors.textMuted}>
                  {studyTimeStats.completedCount} concluídos
                </Text>
              </View>
            </View>
          ) : (
            <Text variant="small" color={colors.textMuted}>
              Nenhum tempo registrado ainda
            </Text>
          )}
        </View>
      </View>

      {/* 3. Most vs Least Explored Categories */}
      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          CATEGORIAS MAIS ESTUDADAS VS. MENOS EXPLORADAS
        </Text>

        <View style={styles.card}>
          <Text variant="caption" color={colors.textSecondary}>
            Mais ativas
          </Text>
          {categoryInsights.mostActive.length === 0 ? (
            <Text variant="caption" color={colors.textMuted}>
              Estude conteúdos, escreva notas ou registre aplicações para destacar suas áreas principais.
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {categoryInsights.mostActive.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    router.push({ pathname: '/knowledge/[id]' as never, params: { id: item.id } })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => ({ gap: 6, opacity: pressed ? 0.7 : 1 })}
                >
                  <View style={styles.catRow}>
                    <Text variant="small" style={{ fontFamily: fonts.medium }}>
                      {item.label}
                    </Text>
                    <View style={styles.catMeta}>
                      <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                        Nv. {String(item.level).padStart(2, '0')} · {levelLabel(item.level)}
                      </Text>
                      <ChevronRight size={13} color={colors.textMuted} />
                    </View>
                  </View>
                  <ProgressBar
                    progress={Math.min(1, item.activityScore / Math.max(1, categoryInsights.mostActive[0]?.activityScore ?? 1))}
                    height={2}
                  />
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.cardDivider} />

          <Text variant="caption" color={colors.textSecondary}>
            Menos exploradas
          </Text>
          <View style={{ gap: 8 }}>
            {categoryInsights.leastExplored.map((item) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  router.push({ pathname: '/knowledge/[id]' as never, params: { id: item.id } })
                }
                accessibilityRole="button"
                style={({ pressed }) => [styles.catRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Text variant="small" color={colors.textSecondary}>
                  {item.label}
                </Text>
                <View style={styles.catMeta}>
                  <Text variant="caption" color={colors.textMuted}>
                    {item.activityScore === 0
                      ? 'Sem atividade'
                      : `Nv. ${String(item.level).padStart(2, '0')}`}
                  </Text>
                  <ChevronRight size={13} color={colors.textMuted} />
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {/* 4. Quiz Evolution */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            EVOLUÇÃO DOS QUIZZES
          </Text>
          {quizStats.count > 0 ? (
            <Text variant="caption" color={colors.textSecondary} style={styles.tabular}>
              Média {quizStats.average}% ({quizStats.count})
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <MinimalSparkline
            values={quizStats.values}
            labels={quizStats.labels}
            emptyLabel={
              quizStats.count > 0
                ? `${quizStats.count} quiz(zes) registrados com 0% de acerto.`
                : 'Nenhum quiz concluído ainda.'
            }
          />
        </View>
      </View>

      {/* 5. Practical Applications */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            APLICAÇÕES PRÁTICAS REALIZADAS
          </Text>
          <Pressable
            onPress={() => router.push('/applications' as never)}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text variant="caption" color={colors.textSecondary}>
              Registrar aplicação →
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text variant="heading" style={styles.tabular}>
              {applications.length}
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {summaries.length} resumos · {notes.length} notas
            </Text>
          </View>
          {applications.length === 0 ? (
            <Text variant="caption" color={colors.textMuted}>
              Nenhuma aplicação prática registrada ainda.
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {applications.slice(0, 3).map((app) => (
                <View key={app.id} style={styles.appPreviewRow}>
                  <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                    {app.title}
                  </Text>
                  <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                    {branchLabelMap.get(app.categoryId) ?? app.categoryId} ·{' '}
                    {shortDate(app.date || app.createdAt)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* 6. Recent Activity History */}
      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          HISTÓRICO RECENTE DE ATIVIDADES
        </Text>
        {recentActivities.length === 0 ? (
          <View style={styles.card}>
            <Text variant="caption" color={colors.textMuted}>
              Nenhuma atividade registrada ainda.
            </Text>
          </View>
        ) : (
          <View style={styles.timelineCard}>
            {recentActivities.map((item, index) => (
              <View
                key={item.id}
                style={[
                  styles.timelineRow,
                  index === recentActivities.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="micro" color={colors.textMuted}>
                    {item.tag.toUpperCase()} · {shortDate(item.date)}
                  </Text>
                  <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                    {item.detail}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    marginTop: space.xxl,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: 12,
  },
  studyTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 2,
  },
  appPreviewRow: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
    gap: 2,
  },
  timelineCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  timelineRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
