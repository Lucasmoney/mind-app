import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ChevronRight,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  KNOWLEDGE_THRESHOLDS,
  KNOWLEDGE_TREE,
  evidencePoints,
  levelForPoints,
  levelLabel,
  type KnowledgeNode,
} from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useVideosStore } from '@/state/videos';
import { useUiStore } from '@/state/ui';
import { DEMO_QUIZZES, VIDEO_BY_ID } from '@/data/demo/catalog';
import { shortDate } from '@/lib/format';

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

interface ActivityRowItem {
  id: string;
  kindLabel: string;
  title: string;
  subtitle: string;
  date: string;
  onPress: () => void;
}

export default function KnowledgeCategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const categoryId = id ?? '';

  const evidence = useEconomyStore((state) => state.evidence);
  const applications = useEconomyStore((state) => state.applications);
  const customBranches = useEconomyStore((state) => state.customBranches);
  const customSubcategories = useEconomyStore((state) => state.customSubcategories);
  const addCustomSubcategory = useEconomyStore((state) => state.addCustomSubcategory);
  const removeCustomSubcategory = useEconomyStore((state) => state.removeCustomSubcategory);
  const removeCustomCategory = useEconomyStore((state) => state.removeCustomCategory);

  const progress = useLibraryStore((state) => state.progress);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const notes = useLibraryStore((state) => state.notes);
  const quizzes = useLibraryStore((state) => state.quizzes);
  const attempts = useLibraryStore((state) => state.attempts);
  const cachedVideos = useVideosStore((state) => state.videos);
  const showToast = useUiStore((state) => state.showToast);

  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [subTitle, setSubTitle] = useState('');
  const [subSummary, setSubSummary] = useState('');
  const [selectedSub, setSelectedSub] = useState<(KnowledgeNode & { isCustom?: boolean }) | null>(null);

  const builtInBranch = useMemo(
    () => KNOWLEDGE_TREE.find((item) => item.id === categoryId),
    [categoryId],
  );
  const customBranch = useMemo(
    () => customBranches.find((item) => item.id === categoryId),
    [categoryId, customBranches],
  );
  const branch = builtInBranch ?? customBranch;
  const isCustomBranch = Boolean(customBranch && !builtInBranch);

  const branchEvidence = useMemo(
    () => evidence.filter((item) => item.categoryId === categoryId),
    [categoryId, evidence],
  );
  const points = useMemo(() => evidencePoints(branchEvidence), [branchEvidence]);
  const level = useMemo(() => levelForPoints(points), [points]);
  const prevThreshold = KNOWLEDGE_THRESHOLDS[level - 1] ?? 0;
  const nextThreshold = KNOWLEDGE_THRESHOLDS[level] ?? prevThreshold;
  const levelProgress =
    nextThreshold > prevThreshold
      ? Math.min(1, Math.max(0, (points - prevThreshold) / (nextThreshold - prevThreshold)))
      : 1;

  const subcategories = useMemo(() => {
    if (!branch) return [];
    const builtInNodes = branch.nodes.map((node) => ({ ...node, isCustom: false }));
    const userNodes = (customSubcategories[categoryId] ?? []).map((node) => ({
      ...node,
      isCustom: true,
    }));
    return [...builtInNodes, ...userNodes];
  }, [branch, categoryId, customSubcategories]);

  const filteredActivity = useMemo(() => {
    if (!branch) {
      return {
        studied: [] as typeof progress[string][],
        summaries: [] as typeof summaries,
        mindmaps: [] as typeof mindmaps,
        notes: [] as typeof notes,
        attempts: [] as typeof attempts,
        applications: [] as typeof applications,
        rows: [] as ActivityRowItem[],
      };
    }

    const acceptedCategoryIds = new Set(RELATED_CATALOG_IDS[categoryId] ?? [categoryId]);
    const evidenceSourceIds = new Set(branchEvidence.map((item) => item.sourceId));
    const normalizedLabel = branch.label.trim().toLowerCase();

    const videoMatches = (videoId?: string): boolean => {
      if (!videoId) return false;
      if (evidenceSourceIds.has(videoId)) return true;
      const video = cachedVideos[videoId] ?? VIDEO_BY_ID[videoId];
      if (!video) return false;
      return video.categoryIds.some((cat) => acceptedCategoryIds.has(cat));
    };

    const resolveTitle = (videoId?: string): string => {
      if (!videoId) return 'Conteúdo';
      return cachedVideos[videoId]?.title ?? VIDEO_BY_ID[videoId]?.title ?? videoId;
    };

    const matchedStudied = Object.values(progress).filter((entry) => videoMatches(entry.videoId));
    const matchedSummaries = summaries.filter((item) => videoMatches(item.videoId));
    const matchedMindmaps = mindmaps.filter(
      (item) => videoMatches(item.videoId) || evidenceSourceIds.has(item.id),
    );
    const matchedNotes = notes.filter(
      (item) =>
        videoMatches(item.videoId) ||
        evidenceSourceIds.has(item.id) ||
        item.tags.some((tag) => {
          const clean = tag.trim().toLowerCase();
          return clean === categoryId.toLowerCase() || clean === normalizedLabel;
        }),
    );

    const quizById = new Map<string, { title: string; videoId?: string }>();
    for (const q of Object.values(DEMO_QUIZZES)) {
      quizById.set(q.id, { title: q.title, videoId: q.videoId });
    }
    for (const q of quizzes) {
      quizById.set(q.id, { title: q.title, videoId: q.videoId });
    }

    const matchedAttempts = attempts.filter((attempt) => {
      const quiz = quizById.get(attempt.quizId);
      return (
        evidenceSourceIds.has(attempt.id) ||
        evidenceSourceIds.has(attempt.quizId) ||
        videoMatches(quiz?.videoId)
      );
    });

    const matchedApplications = applications.filter((item) => item.categoryId === categoryId);

    const rows: ActivityRowItem[] = [
      ...matchedApplications.map((app) => ({
        id: `app-${app.id}`,
        kindLabel: 'Aplicação',
        title: app.title,
        subtitle: app.result || app.description,
        date: app.date || app.createdAt,
        onPress: () => router.push('/applications' as never),
      })),
      ...matchedNotes.map((note) => ({
        id: `note-${note.id}`,
        kindLabel: 'Anotação',
        title: note.title,
        subtitle: note.body.slice(0, 80) || 'Nota salva',
        date: note.updatedAt || note.createdAt,
        onPress: () =>
          router.push({ pathname: '/note/[id]', params: { id: note.id } }),
      })),
      ...matchedMindmaps.map((map) => ({
        id: `map-${map.id}`,
        kindLabel: 'Mapa mental',
        title: map.title,
        subtitle: `${map.nodes.length} nós`,
        date: map.updatedAt || map.createdAt,
        onPress: () =>
          router.push({ pathname: '/mindmap/[id]', params: { id: map.id } }),
      })),
      ...matchedSummaries.map((summary) => ({
        id: `sum-${summary.id}`,
        kindLabel: 'Resumo',
        title: resolveTitle(summary.videoId),
        subtitle: summary.content.centralIdea,
        date: summary.createdAt,
        onPress: () =>
          router.push({
            pathname: '/ai/[videoId]',
            params: { videoId: summary.videoId, tab: 'summary' },
          }),
      })),
      ...matchedAttempts.map((attempt) => {
        const quiz = quizById.get(attempt.quizId);
        const pct =
          attempt.maxScore > 0 ? Math.round((attempt.score / attempt.maxScore) * 100) : 0;
        return {
          id: `quiz-${attempt.id}`,
          kindLabel: 'Quiz',
          title: quiz?.title ?? 'Quiz realizado',
          subtitle: `${attempt.score}/${attempt.maxScore} (${pct}%)`,
          date: attempt.completedAt,
          onPress: () => {
            if (quiz?.videoId) {
              router.push({
                pathname: '/quiz/[videoId]',
                params: { videoId: quiz.videoId },
              });
            }
          },
        };
      }),
      ...matchedStudied.map((entry) => {
        const pct = Math.min(
          100,
          Math.round((entry.positionSeconds / Math.max(1, entry.durationSeconds)) * 100),
        );
        return {
          id: `vid-${entry.videoId}`,
          kindLabel: 'Conteúdo',
          title: resolveTitle(entry.videoId),
          subtitle: entry.completed ? 'Concluído' : `${pct}% assistido`,
          date: entry.updatedAt,
          onPress: () =>
            router.push({ pathname: '/player/[id]', params: { id: entry.videoId } }),
        };
      }),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return {
      studied: matchedStudied,
      summaries: matchedSummaries,
      mindmaps: matchedMindmaps,
      notes: matchedNotes,
      attempts: matchedAttempts,
      applications: matchedApplications,
      rows,
    };
  }, [
    applications,
    attempts,
    branch,
    branchEvidence,
    cachedVideos,
    categoryId,
    mindmaps,
    notes,
    progress,
    quizzes,
    router,
    summaries,
  ]);

  if (!branch) {
    return (
      <Screen>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <EmptyState
          title="Área não encontrada"
          description="Esta área pode ter sido removida da sua árvore de conhecimento."
        />
      </Screen>
    );
  }

  const handleDeleteCategory = () => {
    Alert.alert(
      'Remover área personalizada?',
      `"${branch.label}" e suas subcategorias personalizadas serão removidas.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () => {
            removeCustomCategory(categoryId);
            showToast('Área removida.');
            router.back();
          },
        },
      ],
    );
  };

  const handleCreateSubcategory = () => {
    const trimmedTitle = subTitle.trim();
    if (!trimmedTitle) return;
    addCustomSubcategory(
      categoryId,
      trimmedTitle,
      subSummary.trim() || 'Subtema personalizado.',
    );
    setSubTitle('');
    setSubSummary('');
    setSubSheetOpen(false);
    showToast('Subcategoria adicionada.');
  };

  const activityCounts = [
    { label: 'Conteúdos', value: filteredActivity.studied.length },
    { label: 'Resumos', value: filteredActivity.summaries.length },
    { label: 'Mapas', value: filteredActivity.mindmaps.length },
    { label: 'Anotações', value: filteredActivity.notes.length },
    { label: 'Quizzes', value: filteredActivity.attempts.length },
    { label: 'Aplicações', value: filteredActivity.applications.length },
  ];

  return (
    <Screen>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="caption" color={colors.textMuted}>
          Árvore de conhecimento
        </Text>
        {isCustomBranch ? (
          <IconButton
            accessibilityLabel="Remover área"
            icon={<Trash2 size={18} color={colors.danger} strokeWidth={1.5} />}
            onPress={handleDeleteCategory}
          />
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {/* Branch Header & Level Card */}
      <View style={{ marginTop: space.sm, gap: 6 }}>
        <Text variant="title">{branch.label}</Text>
        <Text variant="small" color={colors.textMuted}>
          {branch.description}
        </Text>
      </View>

      <View style={styles.levelCard}>
        <View style={styles.levelTopRow}>
          <Text variant="bodyStrong">
            Nível {String(level).padStart(2, '0')} · {levelLabel(level)}
          </Text>
          <Text variant="caption" color={colors.textSecondary} style={styles.tabular}>
            {points} pts
          </Text>
        </View>
        <ProgressBar progress={levelProgress} height={3} />
        <Text variant="caption" color={colors.textMuted}>
          {level < KNOWLEDGE_THRESHOLDS.length
            ? `${points} / ${nextThreshold} pontos para o Nível ${String(level + 1).padStart(2, '0')}`
            : 'Nível máximo atingido nesta área.'}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          Notas +2 · Conceitos +2 · Quizzes +3 · Aplicações/Projetos +5
        </Text>
      </View>

      {/* Subcategories */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            SUBCATEGORIAS ({subcategories.length})
          </Text>
          <Pressable
            onPress={() => setSubSheetOpen(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.addSubBtn, { opacity: pressed ? 0.68 : 1 }]}
          >
            <Plus size={12} color={colors.textSecondary} strokeWidth={1.6} />
            <Text variant="caption" color={colors.textSecondary}>
              Nova subcategoria
            </Text>
          </Pressable>
        </View>

        {subcategories.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text variant="caption" color={colors.textMuted}>
              Nenhuma subcategoria ainda. Adicione subtemas livres para organizar seu estudo.
            </Text>
          </View>
        ) : (
          <View style={styles.subList}>
            {subcategories.map((sub) => (
              <Pressable
                key={sub.id}
                onPress={() => setSelectedSub(sub)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.subCard, { opacity: pressed ? 0.72 : 1 }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="small" style={{ fontFamily: fonts.medium }}>
                    {sub.title}
                  </Text>
                  {sub.summary ? (
                    <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                      {sub.summary}
                    </Text>
                  ) : null}
                </View>

                {sub.isCustom ? (
                  <Pressable
                    onPress={() => removeCustomSubcategory(categoryId, sub.id)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Remover ${sub.title}`}
                    style={{ padding: 4 }}
                  >
                    <X size={14} color={colors.textMuted} strokeWidth={1.5} />
                  </Pressable>
                ) : (
                  <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
                )}
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Filtered Activity */}
      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          ATIVIDADE REAL NESTA ÁREA
        </Text>

        <View style={styles.countsGrid}>
          {activityCounts.map((item) => (
            <View key={item.label} style={styles.countCell}>
              <Text variant="subheading" style={styles.tabular}>
                {item.value}
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>

        {filteredActivity.rows.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text variant="caption" color={colors.textMuted}>
              Nenhuma atividade registrada nesta área ainda. Explore conteúdos, crie anotações ou registre uma aplicação prática.
            </Text>
          </View>
        ) : (
          <View style={styles.activityList}>
            {filteredActivity.rows.slice(0, 12).map((row) => (
              <Pressable
                key={row.id}
                onPress={row.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.activityRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="micro" color={colors.textMuted}>
                    {row.kindLabel.toUpperCase()} · {shortDate(row.date)}
                  </Text>
                  <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                    {row.title}
                  </Text>
                  {row.subtitle ? (
                    <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                      {row.subtitle}
                    </Text>
                  ) : null}
                </View>
                <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Primary Actions */}
      <View style={{ marginTop: space.xxl, gap: 10 }}>
        <Button
          label="Registrar aplicação prática"
          fullWidth
          onPress={() =>
            router.push({
              pathname: '/applications' as never,
              params: { categoryId },
            })
          }
        />
        <Button
          label={`Explorar ${branch.label}`}
          variant="secondary"
          fullWidth
          icon={<Search size={15} color={colors.text} strokeWidth={1.5} />}
          onPress={() =>
            router.push({
              pathname: '/search',
              params: { q: branch.label },
            } as never)
          }
        />
      </View>

      {/* Add Subcategory Sheet */}
      <Sheet
        visible={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title="Nova subcategoria"
      >
        <View style={{ gap: 14, paddingBottom: space.md }}>
          <Field
            label="Título"
            value={subTitle}
            onChangeText={setSubTitle}
            placeholder="Ex.: Teoria dos jogos, Epistemologia"
            maxLength={50}
          />
          <Field
            label="Resumo (opcional)"
            value={subSummary}
            onChangeText={setSubSummary}
            placeholder="Breve descrição do recorte"
            multiline
            maxLength={140}
          />
          <Button
            label="Adicionar subcategoria"
            fullWidth
            disabled={!subTitle.trim()}
            onPress={handleCreateSubcategory}
          />
        </View>
      </Sheet>

      {/* Subcategory Quick Action Sheet */}
      <Sheet
        visible={Boolean(selectedSub)}
        onClose={() => setSelectedSub(null)}
        title={selectedSub?.title ?? 'Subcategoria'}
      >
        {selectedSub ? (
          <View style={{ gap: 14, paddingBottom: space.md }}>
            {selectedSub.summary ? (
              <Text variant="small" color={colors.textMuted}>
                {selectedSub.summary}
              </Text>
            ) : null}
            <Button
              label="Explorar no YouTube"
              fullWidth
              icon={<Search size={15} color={colors.black} strokeWidth={1.5} />}
              onPress={() => {
                const subQuery = `${branch.label} ${selectedSub.title}`;
                setSelectedSub(null);
                router.push({
                  pathname: '/search',
                  params: { q: subQuery },
                } as never);
              }}
            />
            <Button
              label="Registrar aplicação prática"
              variant="secondary"
              fullWidth
              onPress={() => {
                const subId = selectedSub.id;
                setSelectedSub(null);
                router.push({
                  pathname: '/applications' as never,
                  params: { categoryId, subcategoryId: subId },
                });
              }}
            />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelCard: {
    marginTop: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: 10,
  },
  levelTopRow: {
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
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addSubBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  subList: {
    gap: 8,
  },
  subCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 12,
  },
  countsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countCell: {
    width: '31.5%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 2,
  },
  activityList: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 14,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
