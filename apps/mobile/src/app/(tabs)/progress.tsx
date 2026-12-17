import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Settings, ShoppingBag, Swords, User } from 'lucide-react-native';
import {
  KNOWLEDGE_DISCLAIMER,
  KNOWLEDGE_THRESHOLDS,
  KNOWLEDGE_TREE,
  computeKnowledgeLevels,
  levelFromXp,
  levelLabel,
} from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { AppHeader } from '@/components/ui/AppHeader';
import { Text } from '@/components/ui/Text';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { CharacterPortrait } from '@/components/content/CharacterPortrait';
import { PetGlyph } from '@/components/content/PetGlyph';
import { Sheet } from '@/components/ui/Sheet';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { EQUIPMENT_BY_ID, PET_BY_ID } from '@/data/demo/rpg';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={{ flex: 1, gap: 3 }}>
      <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text variant="caption" color={colors.textMuted}>{label}</Text>
    </View>
  );
}

export default function ProgressScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const title = useProfileStore((state) => state.title);
  const equipped = useProfileStore((state) => state.equipped);
  const activePetId = useProfileStore((state) => state.activePetId);
  const coins = useEconomyStore((state) => state.economy.coins);
  const xp = useEconomyStore((state) => state.economy.xp);
  const inventory = useEconomyStore((state) => state.inventory);
  const evidence = useEconomyStore((state) => state.evidence);
  const progress = useLibraryStore((state) => state.progress);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const notes = useLibraryStore((state) => state.notes);
  const attempts = useLibraryStore((state) => state.attempts);

  const [branch, setBranch] = useState<string | null>(null);

  const level = useMemo(() => levelFromXp(xp), [xp]);
  const knowledgeLevels = useMemo(
    () => computeKnowledgeLevels(evidence, new Date().toISOString()),
    [evidence],
  );
  const applied = evidence.filter((item) => item.kind === 'application' || item.kind === 'project').length;
  const selectedBranch = KNOWLEDGE_TREE.find((item) => item.id === branch);
  const selectedLevel = knowledgeLevels.find((item) => item.categoryId === branch);
  const pet = activePetId ? PET_BY_ID[activePetId] : undefined;
  const equippedItems = inventory.filter((item) => item.equipped);

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <AppHeader
          title="Progresso"
          coins={coins}
          displayName={displayName}
          onProfile={() => router.push('/profile')}
          right={
            <Pressable onPress={() => router.push('/settings')} hitSlop={10} accessibilityLabel="Configurações">
              <Settings size={18} color={colors.textSecondary} strokeWidth={1.5} />
            </Pressable>
          }
        />
      </View>

      <View style={{ paddingHorizontal: 20, alignItems: 'center', gap: 4 }}>
        <CharacterPortrait size={200} equipped={equipped} pet={pet?.species} />
        <Text variant="heading" style={{ marginTop: 6 }}>Nível {String(level.level).padStart(2, '0')}</Text>
        <Text variant="caption" color={colors.textMuted}>{title} · {displayName}</Text>
        <View style={{ width: '100%', marginTop: 14, gap: 6 }}>
          <ProgressBar progress={level.progress} height={3} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" color={colors.textMuted}>
              {level.xpIntoLevel} / {level.xpForNextLevel} XP
            </Text>
            <Text variant="caption" color={colors.textMuted}>Total {xp} XP</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 16 }}>
          <View style={styles.statCard}>
            <CoinGlyph size={15} />
            <View>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{coins}</Text>
              <Text variant="caption" color={colors.textMuted}>Moedas</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={{ width: 13, height: 13, borderRadius: 7, borderWidth: 1, borderColor: colors.textSecondary }} />
            <View>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{applied}</Text>
              <Text variant="caption" color={colors.textMuted}>Conhecimento aplicado</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: 14 }}>
        <Text variant="micro" color={colors.textMuted}>ESTATÍSTICAS</Text>
        <View style={{ flexDirection: 'row' }}>
          <Stat label="Conteúdos estudados" value={Object.keys(progress).length} />
          <Stat label="Resumos criados" value={summaries.length} />
          <Stat label="Mapas mentais" value={mindmaps.length} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Stat label="Anotações" value={notes.length} />
          <Stat label="Quizzes" value={attempts.length} />
          <Stat label="Aplicações" value={applied} />
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="micro" color={colors.textMuted}>ÁRVORE DE CONHECIMENTO</Text>
          <Swords size={14} color={colors.textMuted} strokeWidth={1.5} />
        </View>
        {knowledgeLevels.map((item) => {
          const definition = KNOWLEDGE_TREE.find((branchItem) => branchItem.id === item.categoryId);
          if (!definition) return null;
          const previous = KNOWLEDGE_THRESHOLDS[item.level - 1] ?? 0;
          const next = KNOWLEDGE_THRESHOLDS[item.level] ?? previous;
          const ratio = next > previous ? Math.min(1, (item.evidencePoints - previous) / (next - previous)) : 1;
          return (
            <Pressable
              key={item.categoryId}
              onPress={() => setBranch(item.categoryId)}
              accessibilityRole="button"
              style={({ pressed }) => ({ gap: 6, opacity: pressed ? 0.7 : 1 })}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="small" style={{ fontFamily: fonts.medium }}>{definition.label}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Text variant="caption" color={colors.textMuted}>Nível {item.level} · {levelLabel(item.level)}</Text>
                  <ChevronRight size={12} color={colors.textMuted} />
                </View>
              </View>
              <ProgressBar progress={ratio} height={2} />
            </Pressable>
          );
        })}
        <Text variant="caption" color={colors.textMuted}>{KNOWLEDGE_DISCLAIMER}</Text>
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: 12 }}>
        <Text variant="micro" color={colors.textMuted}>EQUIPAMENTOS</Text>
        {equippedItems.length === 0 ? (
          <Text variant="caption" color={colors.textMuted}>Nada equipado ainda. A loja tem capas, armas e amuletos.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {equippedItems.map((item) => {
              const definition = EQUIPMENT_BY_ID[item.itemId];
              return (
                <View key={item.itemId} style={styles.itemCard}>
                  <Text variant="caption" color={colors.textMuted}>{definition?.slot ?? item.kind}</Text>
                  <Text variant="small" numberOfLines={2}>{definition?.name ?? item.itemId}</Text>
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: 12 }}>
        <Text variant="micro" color={colors.textMuted}>MASCOTES</Text>
        {pet ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12 }}>
            <PetGlyph species={pet.species} rarity={pet.rarity} size={44} />
            <View style={{ flex: 1 }}>
              <Text variant="small" style={{ fontFamily: fonts.medium }}>{pet.name}</Text>
              <Text variant="caption" color={colors.textMuted}>{pet.description}</Text>
            </View>
          </View>
        ) : (
          <Text variant="caption" color={colors.textMuted}>Nenhuma mascote ativa. Compre uma na loja e equipe no perfil.</Text>
        )}
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: 8 }}>
        <Button label="Missões" variant="secondary" fullWidth icon={<Swords size={15} color={colors.text} strokeWidth={1.5} />} onPress={() => router.push('/missions')} />
        <Button label="Loja" variant="secondary" fullWidth icon={<ShoppingBag size={15} color={colors.text} strokeWidth={1.5} />} onPress={() => router.push('/shop')} />
        <Button label="Perfil" variant="ghost" fullWidth icon={<User size={15} color={colors.textMuted} strokeWidth={1.5} />} onPress={() => router.push('/profile')} />
      </View>

      <Sheet visible={Boolean(branch)} onClose={() => setBranch(null)} title={selectedBranch?.label ?? 'Conhecimento'}>
        <View style={{ gap: 16 }}>
          <Text variant="small" color={colors.textMuted}>{selectedBranch?.description}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="bodyStrong">Nível {selectedLevel?.level ?? 1} · {levelLabel(selectedLevel?.level ?? 1)}</Text>
            <Text variant="caption" color={colors.textMuted}>{selectedLevel?.evidencePoints ?? 0} pontos de evidência</Text>
          </View>
          <View style={{ gap: 10 }}>
            {selectedBranch?.nodes.map((node, index) => {
              const unlocked = index < (selectedLevel?.level ?? 1);
              return (
                <View key={node.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: unlocked ? colors.text : colors.lineStrong }} />
                  <View style={{ flex: 1 }}>
                    <Text variant="small" color={unlocked ? colors.text : colors.textMuted}>{node.title}</Text>
                    <Text variant="caption" color={colors.textMuted}>{node.summary}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          <Text variant="caption" color={colors.textMuted}>{KNOWLEDGE_DISCLAIMER}</Text>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = {
  statCard: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    backgroundColor: colors.surface,
  },
  itemCard: {
    width: 120,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 10,
    gap: 4,
    backgroundColor: colors.surface,
  },
};
