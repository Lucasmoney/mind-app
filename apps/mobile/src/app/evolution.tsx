import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Compass, Lock } from 'lucide-react-native';
import { EVOLUTION_TITLES, levelFromXp, titleForLevel, type EvolutionEvent } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { VIDEO_BY_ID } from '@/data/demo/catalog';
import { shortDate } from '@/lib/format';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useVideosStore } from '@/state/videos';
import { ACHIEVEMENTS } from '@/features/progress/achievements';

const EVENT_KIND_LABEL: Record<EvolutionEvent['kind'], string> = {
  level_up: 'Nível',
  title_unlocked: 'Título',
  branch_level_up: 'Área',
  application: 'Aplicação',
  achievement: 'Marco',
};

export default function EvolutionScreen() {
  const router = useRouter();
  const xp = useEconomyStore((state) => state.economy.xp);
  const evolutionHistory = useEconomyStore((state) => state.evolutionHistory);
  const applications = useEconomyStore((state) => state.applications);
  const evidence = useEconomyStore((state) => state.evidence);

  const progress = useLibraryStore((state) => state.progress);
  const notes = useLibraryStore((state) => state.notes);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const attempts = useLibraryStore((state) => state.attempts);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const getVideoById = useVideosStore((state) => state.getVideoById);

  const level = useMemo(() => levelFromXp(xp), [xp]);
  const currentTitle = titleForLevel(level.level);

  const currentTierMin = useMemo(() => {
    let min = EVOLUTION_TITLES[0]?.minLevel ?? 1;
    for (const tier of EVOLUTION_TITLES) {
      if (level.level >= tier.minLevel) min = tier.minLevel;
    }
    return min;
  }, [level.level]);

  const sortedHistory = useMemo(
    () => [...evolutionHistory].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [evolutionHistory],
  );

  const stats = useMemo(() => {
    const categories = new Set<string>();
    for (const videoId of Object.keys(progress)) {
      const video = getVideoById(videoId) ?? VIDEO_BY_ID[videoId];
      for (const catId of video?.categoryIds ?? []) categories.add(catId);
    }
    for (const app of applications) {
      if (app.categoryId) categories.add(app.categoryId);
    }
    const evidenceApplied = evidence.filter(
      (item) => item.kind === 'application' || item.kind === 'project',
    ).length;

    return {
      watched: Object.keys(progress).length,
      notes: notes.length,
      summaries: summaries.length,
      mindmaps: mindmaps.length,
      quizzes: attempts.length,
      applied: Math.max(applications.length, evidenceApplied),
      level: level.level,
      saved: savedVideos.length,
      categoriesExplored: categories.size,
    };
  }, [
    applications,
    attempts.length,
    evidence,
    getVideoById,
    level.level,
    mindmaps.length,
    notes.length,
    progress,
    savedVideos.length,
    summaries.length,
  ]);

  const unlockedCount = useMemo(
    () => ACHIEVEMENTS.filter((item) => item.earned(stats)).length,
    [stats],
  );

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="subheading">Evolução</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <Text variant="micro" color={colors.textMuted}>
            NÍVEL {String(level.level).padStart(2, '0')}
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            Total acumulado: {xp} XP
          </Text>
        </View>
        <Text variant="title">{currentTitle}</Text>
        <View style={{ gap: 6, marginTop: 4 }}>
          <ProgressBar progress={level.progress} height={3} />
          <View style={styles.summaryBottom}>
            <Text variant="caption" color={colors.textMuted}>
              {level.xpIntoLevel} / {level.xpForNextLevel} XP para o próximo nível
            </Text>
            <Text variant="caption" color={colors.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
              {Math.round(level.progress * 100)}%
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          TÍTULOS EVOLUTIVOS
        </Text>
        <View style={styles.timeline}>
          {EVOLUTION_TITLES.map((tier, index) => {
            const unlocked = level.level >= tier.minLevel;
            const isCurrent = tier.minLevel === currentTierMin;
            const isLast = index === EVOLUTION_TITLES.length - 1;

            return (
              <View key={tier.title} style={styles.tierRow}>
                <View style={styles.railCol}>
                  <View
                    style={[
                      styles.node,
                      isCurrent
                        ? styles.nodeCurrent
                        : unlocked
                          ? styles.nodeUnlocked
                          : styles.nodeLocked,
                    ]}
                  />
                  {!isLast ? (
                    <View
                      style={[
                        styles.connector,
                        { backgroundColor: unlocked ? colors.lineStrong : colors.line },
                      ]}
                    />
                  ) : null}
                </View>

                <View style={[styles.tierBody, !isLast && { paddingBottom: space.lg }]}>
                  <View style={styles.tierHeader}>
                    <Text
                      variant="small"
                      color={unlocked ? colors.text : colors.textMuted}
                      style={{ fontFamily: isCurrent ? fonts.semibold : fonts.medium }}
                    >
                      {tier.title}
                    </Text>
                    <Text variant="caption" color={isCurrent ? colors.textSecondary : colors.textMuted}>
                      Nível {tier.minLevel}+
                      {isCurrent ? ' · Atual' : unlocked ? ' · Desbloqueado' : ' · Bloqueado'}
                    </Text>
                  </View>
                  <Text variant="caption" color={colors.textMuted}>
                    {tier.description}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          HISTÓRICO DE MARCOS
        </Text>

        {sortedHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <EmptyState
              icon={<Compass size={22} color={colors.textMuted} strokeWidth={1.4} />}
              title="Nenhum marco registrado ainda"
              description="XP e marcos de evolução são registrados automaticamente a partir de atividades reais de estudo — nunca apenas por abrir o app ou assistir passivamente."
            />
          </View>
        ) : (
          <View style={styles.list}>
            {sortedHistory.map((event) => (
              <View key={event.id} style={styles.historyRow}>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text variant="micro" color={colors.textMuted}>
                      {EVENT_KIND_LABEL[event.kind].toUpperCase()}
                    </Text>
                    <Text variant="caption" color={colors.textMuted}>
                      · {shortDate(event.occurredAt)}
                    </Text>
                  </View>
                  <Text variant="small" style={{ fontFamily: fonts.medium }}>
                    {event.title}
                  </Text>
                  {event.subtitle ? (
                    <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                      {event.subtitle}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            CONQUISTAS DESBLOQUEADAS
          </Text>
          <Text variant="caption" color={colors.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
            {unlockedCount} / {ACHIEVEMENTS.length}
          </Text>
        </View>

        <View style={styles.list}>
          {ACHIEVEMENTS.map((achievement) => {
            const earned = achievement.earned(stats);
            return (
              <View key={achievement.id} style={styles.achievementRow}>
                <View
                  style={[
                    styles.medal,
                    { borderColor: earned ? colors.textSecondary : colors.line },
                  ]}
                >
                  {earned ? (
                    <Check size={12} color={colors.text} strokeWidth={1.6} />
                  ) : (
                    <Lock size={11} color={colors.textMuted} strokeWidth={1.5} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="small" color={earned ? colors.text : colors.textMuted}>
                    {achievement.title}
                  </Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {achievement.description}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryCard: {
    marginTop: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: 8,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  section: {
    marginTop: space.xxl,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeline: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.lg,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 12,
  },
  railCol: {
    width: 14,
    alignItems: 'center',
  },
  node: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
  },
  nodeCurrent: {
    backgroundColor: colors.text,
    borderWidth: 2,
    borderColor: colors.text,
  },
  nodeUnlocked: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.textSecondary,
  },
  nodeLocked: {
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  connector: {
    width: 1,
    flex: 1,
    marginTop: 4,
  },
  tierBody: {
    flex: 1,
    gap: 3,
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  emptyCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  list: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
  },
  historyRow: {
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  achievementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  medal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.black,
  },
});
