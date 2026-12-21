import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  CheckCircle2,
  ChevronRight,
  Plus,
  Settings,
  ShoppingBag,
  Swords,
  User,
} from 'lucide-react-native';
import {
  KNOWLEDGE_DISCLAIMER,
  KNOWLEDGE_THRESHOLDS,
  KNOWLEDGE_TREE,
  computeAllKnowledgeLevels,
  levelFromXp,
  levelLabel,
  titleForLevel,
  type EquipmentSlot,
  type KnowledgeBranch,
} from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { AppHeader } from '@/components/ui/AppHeader';
import { Text } from '@/components/ui/Text';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { CharacterPortrait } from '@/components/content/CharacterPortrait';
import { EquipmentGlyph } from '@/components/content/EquipmentGlyph';
import { PetGlyph } from '@/components/content/PetGlyph';
import { KnowledgeMapView, type KnowledgeMapBranchItem } from '@/components/content/KnowledgeMapView';
import { EQUIPMENT_BY_ID, PET_BY_ID, PET_STYLES, SLOT_LABELS } from '@/data/demo/rpg';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

type StatMetric = 'studied' | 'summaries' | 'mindmaps' | 'notes' | 'quizzes' | 'applications';

const PREVIEW_SLOTS: readonly EquipmentSlot[] = ['cape', 'weapon', 'amulet', 'book', 'accessory'];

const RARITY_LABELS: Record<string, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Lendário',
};

const COLLAPSED_BRANCH_LIMIT = 6;

export default function ProgressScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const equipped = useProfileStore((state) => state.equipped);
  const activePetId = useProfileStore((state) => state.activePetId);

  const coins = useEconomyStore((state) => state.economy.coins);
  const xp = useEconomyStore((state) => state.economy.xp);
  const evidence = useEconomyStore((state) => state.evidence);
  const applications = useEconomyStore((state) => state.applications);
  const customBranches = useEconomyStore((state) => state.customBranches);
  const customSubcategories = useEconomyStore((state) => state.customSubcategories);
  const petStyles = useEconomyStore((state) => state.petStyles);
  const addCustomCategory = useEconomyStore((state) => state.addCustomCategory);

  const progress = useLibraryStore((state) => state.progress);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const notes = useLibraryStore((state) => state.notes);
  const attempts = useLibraryStore((state) => state.attempts);
  const showToast = useUiStore((state) => state.showToast);

  const [treeMode, setTreeMode] = useState<'list' | 'map'>('list');
  const [showAllBranches, setShowAllBranches] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');

  const level = useMemo(() => levelFromXp(xp), [xp]);
  const evolutionaryTitle = useMemo(() => titleForLevel(level.level), [level.level]);

  const appliedCount = useMemo(() => {
    const ids = new Set<string>();
    for (const item of applications) ids.add(item.id);
    for (const item of evidence) {
      if (item.kind === 'application' || item.kind === 'project') {
        ids.add(item.sourceId);
      }
    }
    return ids.size;
  }, [applications, evidence]);

  const knowledgeBranches = useMemo(() => {
    const nowIso = new Date().toISOString();
    const levels = computeAllKnowledgeLevels(evidence, customBranches, nowIso);
    const levelMap = new Map(levels.map((item) => [item.categoryId, item]));
    const seen = new Set<string>();
    const combined: (KnowledgeBranch & { isCustom?: boolean; order: number })[] = [];

    [...KNOWLEDGE_TREE, ...customBranches].forEach((branch, index) => {
      if (seen.has(branch.id)) return;
      seen.add(branch.id);
      combined.push({
        ...branch,
        isCustom: 'isCustom' in branch && Boolean(branch.isCustom),
        order: index,
      });
    });

    return combined.map((branch) => {
      const info = levelMap.get(branch.id) ?? {
        categoryId: branch.id,
        level: 1,
        evidencePoints: 0,
        updatedAt: nowIso,
      };
      const previous = KNOWLEDGE_THRESHOLDS[info.level - 1] ?? 0;
      const next = KNOWLEDGE_THRESHOLDS[info.level] ?? previous;
      const progressRatio =
        next > previous
          ? Math.min(1, Math.max(0, (info.evidencePoints - previous) / (next - previous)))
          : 1;
      const subcategories = [
        ...branch.nodes.map((node) => ({ id: node.id, title: node.title })),
        ...(customSubcategories[branch.id] ?? []).map((node) => ({ id: node.id, title: node.title })),
      ];

      return {
        id: branch.id,
        label: branch.label,
        isCustom: Boolean(branch.isCustom),
        order: branch.order,
        level: info.level,
        evidencePoints: info.evidencePoints,
        progress: progressRatio,
        subcategories,
      };
    });
  }, [customBranches, customSubcategories, evidence]);

  const orderedListBranches = useMemo(() => {
    return [...knowledgeBranches].sort((a, b) => {
      const aActive = a.evidencePoints > 0;
      const bActive = b.evidencePoints > 0;
      if (aActive && !bActive) return -1;
      if (!aActive && bActive) return 1;
      if (aActive && bActive && b.evidencePoints !== a.evidencePoints) {
        return b.evidencePoints - a.evidencePoints;
      }
      return a.order - b.order;
    });
  }, [knowledgeBranches]);

  const visibleListBranches = showAllBranches
    ? orderedListBranches
    : orderedListBranches.slice(0, COLLAPSED_BRANCH_LIMIT);

  const mapBranches: KnowledgeMapBranchItem[] = useMemo(
    () =>
      knowledgeBranches.map((branch) => ({
        id: branch.id,
        label: branch.label,
        level: branch.level,
        progress: branch.progress,
        evidencePoints: branch.evidencePoints,
        subcategories: branch.subcategories,
      })),
    [knowledgeBranches],
  );

  const pet = activePetId ? PET_BY_ID[activePetId] : undefined;
  const activePetStyleId = activePetId ? petStyles[activePetId] : undefined;
  const activePetStyleLabel =
    PET_STYLES.find((option) => option.id === activePetStyleId)?.label ?? 'Clássico';

  const statItems: { metric: StatMetric; label: string; value: number }[] = [
    { metric: 'studied', label: 'Conteúdos estudados', value: Object.keys(progress).length },
    { metric: 'summaries', label: 'Resumos criados', value: summaries.length },
    { metric: 'mindmaps', label: 'Mapas mentais', value: mindmaps.length },
    { metric: 'notes', label: 'Anotações', value: notes.length },
    { metric: 'quizzes', label: 'Quizzes', value: attempts.length },
    { metric: 'applications', label: 'Aplicações', value: appliedCount },
  ];

  const handleCreateCategory = () => {
    const trimmed = categoryName.trim();
    if (!trimmed) return;
    const created = addCustomCategory(
      trimmed,
      categoryDescription.trim() || 'Área de estudo personalizada.',
    );
    setCategoryName('');
    setCategoryDescription('');
    setCategorySheetOpen(false);
    setShowAllBranches(true);
    showToast(`Área "${created.label}" adicionada.`);
  };

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={styles.sectionPad}>
        <AppHeader
          title="Progresso"
          coins={coins}
          displayName={displayName}
          onProfile={() => router.push('/profile')}
          right={
            <Pressable
              onPress={() => router.push('/settings')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Configurações"
            >
              <Settings size={18} color={colors.textSecondary} strokeWidth={1.5} />
            </Pressable>
          }
        />
      </View>

      {/* 1. Character Portrait -> /character */}
      <View style={[styles.sectionPad, styles.portraitSection]}>
        <Pressable
          onPress={() => router.push('/character' as never)}
          accessibilityRole="button"
          accessibilityLabel="Personalizar personagem"
          style={({ pressed }) => [styles.portraitCard, { opacity: pressed ? 0.78 : 1 }]}
        >
          <CharacterPortrait
            size={196}
            level={level.level}
            equipped={equipped}
            pet={pet?.species}
            petStyle={activePetStyleId}
          />
          <Text variant="caption" color={colors.textMuted} style={styles.portraitHint}>
            Personalizar →
          </Text>
        </Pressable>
      </View>

      {/* 2. Level, Title & XP -> /evolution */}
      <View style={[styles.sectionPad, { marginTop: space.md }]}>
        <Pressable
          onPress={() => router.push('/evolution' as never)}
          accessibilityRole="button"
          accessibilityLabel="Abrir histórico de evolução"
          style={({ pressed }) => [styles.evolutionCard, { opacity: pressed ? 0.76 : 1 }]}
        >
          <View style={styles.evolutionTopRow}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text variant="micro" color={colors.textMuted}>
                NÍVEL {String(level.level).padStart(2, '0')}
              </Text>
              <Text variant="heading">{evolutionaryTitle}</Text>
              <Text variant="caption" color={colors.textMuted}>
                {displayName}
              </Text>
            </View>
            <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.5} />
          </View>

          <View style={{ gap: 6, marginTop: space.md }}>
            <ProgressBar progress={level.progress} height={3} />
            <View style={styles.xpRow}>
              <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                {level.xpIntoLevel} / {level.xpForNextLevel} XP
              </Text>
              <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                Total {xp} XP
              </Text>
            </View>
          </View>

          <Text variant="caption" color={colors.textSecondary} style={{ marginTop: space.sm }}>
            Histórico de evolução →
          </Text>
        </Pressable>
      </View>

      {/* 3. Coins & Applied Knowledge */}
      <View style={[styles.sectionPad, styles.dualCardsRow]}>
        <Pressable
          onPress={() => router.push('/shop')}
          accessibilityRole="button"
          accessibilityLabel="Abrir loja"
          style={({ pressed }) => [styles.statCard, { opacity: pressed ? 0.74 : 1 }]}
        >
          <CoinGlyph size={15} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" style={styles.tabular}>
              {coins}
            </Text>
            <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
              Moedas
            </Text>
          </View>
          <ChevronRight size={13} color={colors.textMuted} strokeWidth={1.5} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/applications' as never)}
          accessibilityRole="button"
          accessibilityLabel="Abrir conhecimento aplicado"
          style={({ pressed }) => [styles.statCard, { opacity: pressed ? 0.74 : 1 }]}
        >
          <CheckCircle2 size={15} color={colors.textSecondary} strokeWidth={1.5} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" style={styles.tabular}>
              {appliedCount}
            </Text>
            <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
              Conhecimento aplicado
            </Text>
          </View>
          <ChevronRight size={13} color={colors.textMuted} strokeWidth={1.5} />
        </Pressable>
      </View>

      {/* 4. Learning Statistics (2x3 clickable grid) */}
      <View style={[styles.sectionPad, styles.blockGap]}>
        <View style={styles.sectionHeaderRow}>
          <Text variant="micro" color={colors.textMuted}>
            ESTATÍSTICAS
          </Text>
          <Pressable
            onPress={() => router.push('/analytics' as never)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Abrir análise de evolução"
            style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
          >
            <Text variant="caption" color={colors.textSecondary}>
              Análise →
            </Text>
          </Pressable>
        </View>

        <View style={styles.statsGrid}>
          {statItems.map((item) => (
            <Pressable
              key={item.metric}
              onPress={() =>
                router.push({
                  pathname: '/stats/[metric]' as never,
                  params: { metric: item.metric },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`${item.label}: ${item.value}`}
              style={({ pressed }) => [styles.gridCell, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text variant="heading" style={styles.tabular}>
                {item.value}
              </Text>
              <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 5. Knowledge Tree (Hero Section) */}
      <View style={[styles.sectionPad, styles.blockGap]}>
        <View style={styles.treeHeaderRow}>
          <Text variant="micro" color={colors.textMuted} style={{ flexShrink: 1 }}>
            ÁRVORE DE CONHECIMENTO
          </Text>
          <View style={styles.treeControls}>
            <View style={styles.modePill} accessibilityRole="tablist">
              <Pressable
                onPress={() => setTreeMode('list')}
                accessibilityRole="tab"
                accessibilityState={{ selected: treeMode === 'list' }}
                style={[styles.modeOption, treeMode === 'list' && styles.modeOptionActive]}
              >
                <Text
                  style={[
                    styles.modeText,
                    { color: treeMode === 'list' ? colors.black : colors.textMuted },
                  ]}
                >
                  Lista
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTreeMode('map')}
                accessibilityRole="tab"
                accessibilityState={{ selected: treeMode === 'map' }}
                style={[styles.modeOption, treeMode === 'map' && styles.modeOptionActive]}
              >
                <Text
                  style={[
                    styles.modeText,
                    { color: treeMode === 'map' ? colors.black : colors.textMuted },
                  ]}
                >
                  Mapa
                </Text>
              </Pressable>
            </View>

            <IconButton
              size={28}
              bordered
              accessibilityLabel="Adicionar área de conhecimento"
              icon={<Plus size={14} color={colors.textSecondary} strokeWidth={1.6} />}
              onPress={() => setCategorySheetOpen(true)}
            />
          </View>
        </View>

        {treeMode === 'list' ? (
          <View style={styles.branchList}>
            {visibleListBranches.map((item) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  router.push({
                    pathname: '/knowledge/[id]' as never,
                    params: { id: item.id },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`${item.label}, nível ${item.level}`}
                style={({ pressed }) => [styles.branchRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={styles.branchTopRow}>
                  <View style={styles.branchTitleGroup}>
                    <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>
                      {item.label}
                    </Text>
                    {item.isCustom ? (
                      <View style={styles.customDot} />
                    ) : null}
                  </View>
                  <View style={styles.branchMeta}>
                    <Text variant="caption" color={colors.textMuted} style={styles.tabular}>
                      Nível {String(item.level).padStart(2, '0')} · {levelLabel(item.level)}
                    </Text>
                    <ChevronRight size={13} color={colors.textMuted} strokeWidth={1.5} />
                  </View>
                </View>
                <ProgressBar progress={item.progress} height={2} />
              </Pressable>
            ))}

            {orderedListBranches.length > COLLAPSED_BRANCH_LIMIT ? (
              <Pressable
                onPress={() => setShowAllBranches((prev) => !prev)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.expandToggle, { opacity: pressed ? 0.65 : 1 }]}
              >
                <Text variant="caption" color={colors.textSecondary}>
                  {showAllBranches
                    ? 'Mostrar menos áreas'
                    : `Ver todas as ${orderedListBranches.length} áreas`}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <KnowledgeMapView
            branches={mapBranches}
            onSelectBranch={(id) =>
              router.push({
                pathname: '/knowledge/[id]' as never,
                params: { id },
              })
            }
          />
        )}

        <Text variant="caption" color={colors.textMuted}>
          {KNOWLEDGE_DISCLAIMER}
        </Text>
      </View>

      {/* 6. Equipment compact summary -> /inventory */}
      <View style={[styles.sectionPad, styles.blockGap]}>
        <View style={styles.sectionHeaderRow}>
          <Text variant="micro" color={colors.textMuted}>
            EQUIPAMENTOS
          </Text>
          <Pressable
            onPress={() => router.push('/inventory' as never)}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
          >
            <Text variant="caption" color={colors.textSecondary}>
              Ver inventário →
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/inventory' as never)}
          accessibilityRole="button"
          accessibilityLabel="Abrir inventário de equipamentos"
          style={({ pressed }) => [styles.slotsRow, { opacity: pressed ? 0.75 : 1 }]}
        >
          {PREVIEW_SLOTS.map((slot) => {
            const itemId = equipped[slot];
            const itemDef = itemId ? EQUIPMENT_BY_ID[itemId] : undefined;
            const isEquipped = Boolean(itemDef);
            return (
              <View
                key={slot}
                style={[
                  styles.slotBox,
                  isEquipped ? styles.slotBoxEquipped : styles.slotBoxEmpty,
                ]}
              >
                <View style={!isEquipped ? { opacity: 0.25 } : undefined}>
                  <EquipmentGlyph
                    artKey={itemDef?.artKey}
                    slot={slot}
                    rarity={itemDef?.rarity}
                    size={26}
                  />
                </View>
                <Text
                  variant="micro"
                  color={isEquipped ? colors.textSecondary : colors.textMuted}
                  numberOfLines={1}
                  style={styles.slotLabel}
                >
                  {itemDef ? itemDef.name : SLOT_LABELS[slot]}
                </Text>
              </View>
            );
          })}
        </Pressable>
      </View>

      {/* 7. Pets compact summary -> /pets */}
      <View style={[styles.sectionPad, styles.blockGap]}>
        <View style={styles.sectionHeaderRow}>
          <Text variant="micro" color={colors.textMuted}>
            MASCOTES
          </Text>
          <Pressable
            onPress={() => router.push('/pets' as never)}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
          >
            <Text variant="caption" color={colors.textSecondary}>
              Ver mascotes →
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/pets' as never)}
          accessibilityRole="button"
          accessibilityLabel="Abrir mascotes"
          style={({ pressed }) => [styles.petSummaryCard, { opacity: pressed ? 0.75 : 1 }]}
        >
          {pet ? (
            <>
              <PetGlyph species={pet.species} rarity={pet.rarity} size={40} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="small" style={{ fontFamily: fonts.medium }}>
                  {pet.name}
                </Text>
                <Text variant="caption" color={colors.textMuted}>
                  {RARITY_LABELS[pet.rarity] ?? pet.rarity} · Estilo {activePetStyleLabel}
                </Text>
              </View>
              <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
            </>
          ) : (
            <>
              <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
                Nenhuma mascote ativa · explorar companheiros
              </Text>
              <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
            </>
          )}
        </Pressable>
      </View>

      {/* 8. Final Navigation Rows */}
      <View style={[styles.sectionPad, { marginTop: space.xxl }]}>
        <View style={styles.navList}>
          <Pressable
            onPress={() => router.push('/missions')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.navRow, { opacity: pressed ? 0.68 : 1 }]}
          >
            <Swords size={16} color={colors.textSecondary} strokeWidth={1.5} />
            <Text variant="small" style={styles.navLabel}>
              Missões
            </Text>
            <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/shop')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.navRow, { opacity: pressed ? 0.68 : 1 }]}
          >
            <ShoppingBag size={16} color={colors.textSecondary} strokeWidth={1.5} />
            <Text variant="small" style={styles.navLabel}>
              Loja
            </Text>
            <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.navRow,
              { borderBottomWidth: 0, opacity: pressed ? 0.68 : 1 },
            ]}
          >
            <User size={16} color={colors.textSecondary} strokeWidth={1.5} />
            <Text variant="small" style={styles.navLabel}>
              Perfil
            </Text>
            <ChevronRight size={14} color={colors.textMuted} strokeWidth={1.5} />
          </Pressable>
        </View>
      </View>

      {/* Add Custom Category Sheet */}
      <Sheet
        visible={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        title="Nova área de conhecimento"
      >
        <View style={{ gap: 14, paddingBottom: space.md }}>
          <Field
            label="Nome da área"
            value={categoryName}
            onChangeText={setCategoryName}
            placeholder="Ex.: Arquitetura, Música, Idiomas"
            maxLength={40}
          />
          <Field
            label="Descrição (opcional)"
            value={categoryDescription}
            onChangeText={setCategoryDescription}
            placeholder="O que você pretende aprofundar nesta área"
            multiline
            maxLength={140}
          />
          <Button
            label="Adicionar área"
            fullWidth
            disabled={!categoryName.trim()}
            onPress={handleCreateCategory}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionPad: {
    paddingHorizontal: space.xl,
  },
  portraitSection: {
    alignItems: 'center',
    marginTop: space.xs,
  },
  portraitCard: {
    alignItems: 'center',
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  portraitHint: {
    marginTop: 4,
  },
  evolutionCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: space.lg,
  },
  evolutionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  xpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dualCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: space.md,
  },
  statCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    backgroundColor: colors.surface,
  },
  blockGap: {
    marginTop: space.xxl,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCell: {
    width: '31.5%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 4,
  },
  treeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  treeControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modePill: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    padding: 2,
  },
  modeOption: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  modeOptionActive: {
    backgroundColor: colors.text,
  },
  modeText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
  },
  branchList: {
    gap: 12,
  },
  branchRow: {
    gap: 6,
  },
  branchTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  branchTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  customDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.gold,
  },
  branchMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  expandToggle: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  slotsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slotBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 6,
    backgroundColor: colors.surface,
  },
  slotBoxEquipped: {
    borderColor: '#4A4A4A',
  },
  slotBoxEmpty: {
    borderColor: '#1A1A1A',
    borderStyle: 'dashed',
  },
  slotLabel: {
    fontSize: 9,
    letterSpacing: 0.2,
    textTransform: 'none',
    textAlign: 'center',
  },
  petSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 12,
  },
  navList: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  navLabel: {
    flex: 1,
    fontFamily: fonts.medium,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
