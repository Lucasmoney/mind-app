import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Lock, Settings, ShoppingBag, Swords } from 'lucide-react-native';
import {
  KNOWLEDGE_TREE,
  computeAllKnowledgeLevels,
  levelFromXp,
  levelLabel,
  titleForLevel,
} from '@mind/core';
import { colors, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { CharacterPortrait } from '@/components/content/CharacterPortrait';
import { PetGlyph } from '@/components/content/PetGlyph';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { EQUIPMENT_BY_ID, PET_BY_ID } from '@/data/demo/rpg';
import { VIDEO_BY_ID, categoryLabel } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { ACHIEVEMENTS } from '@/features/progress/achievements';

export default function ProfileScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const setDisplayName = useProfileStore((state) => state.setDisplayName);
  const equipped = useProfileStore((state) => state.equipped);
  const activePetId = useProfileStore((state) => state.activePetId);
  const coins = useEconomyStore((state) => state.economy.coins);
  const xp = useEconomyStore((state) => state.economy.xp);
  const inventory = useEconomyStore((state) => state.inventory);
  const evidence = useEconomyStore((state) => state.evidence);
  const customBranches = useEconomyStore((state) => state.customBranches);
  const petStyles = useEconomyStore((state) => state.petStyles);
  const equipItem = useEconomyStore((state) => state.equipItem);
  const activatePet = useEconomyStore((state) => state.activatePet);
  const progress = useLibraryStore((state) => state.progress);
  const notes = useLibraryStore((state) => state.notes);
  const summaries = useLibraryStore((state) => state.summaries);
  const mindmaps = useLibraryStore((state) => state.mindmaps);
  const attempts = useLibraryStore((state) => state.attempts);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const showToast = useUiStore((state) => state.showToast);

  const [name, setName] = useState(displayName);
  const [editing, setEditing] = useState(false);

  const level = useMemo(() => levelFromXp(xp), [xp]);
  const evolutionaryTitle = useMemo(() => titleForLevel(level.level), [level.level]);
  const levels = useMemo(
    () => computeAllKnowledgeLevels(evidence, customBranches, new Date().toISOString()),
    [evidence, customBranches],
  );
  const pet = activePetId ? PET_BY_ID[activePetId] : undefined;
  const activePetStyle = activePetId ? petStyles[activePetId] : undefined;
  const equipmentOwned = inventory.filter((item) => item.kind === 'equipment');
  const petsOwned = inventory.filter((item) => item.kind === 'pet');
  const applied = evidence.filter((item) => item.kind === 'application' || item.kind === 'project').length;
  const categoriesExplored = new Set(
    Object.keys(progress).flatMap((videoId) => VIDEO_BY_ID[videoId]?.categoryIds ?? []),
  ).size;

  const stats = {
    watched: Object.keys(progress).length,
    notes: notes.length,
    summaries: summaries.length,
    mindmaps: mindmaps.length,
    quizzes: attempts.length,
    applied,
    level: level.level,
    saved: savedVideos.length,
    categoriesExplored,
  };

  const topBranches = [...levels].sort((a, b) => b.evidencePoints - a.evidencePoints).slice(0, 3);

  const branchLabel = (categoryId: string) =>
    KNOWLEDGE_TREE.find((branch) => branch.id === categoryId)?.label ??
    customBranches.find((branch) => branch.id === categoryId)?.label ??
    categoryLabel(categoryId);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="caption" color={colors.textMuted}>Perfil & RPG</Text>
        <IconButton
          accessibilityLabel="Configurações"
          icon={<Settings size={19} color={colors.textSecondary} strokeWidth={1.5} />}
          onPress={() => router.push('/settings')}
        />
      </View>

      <View style={{ alignItems: 'center', gap: 4, marginTop: 4 }}>
        <Pressable
          onPress={() => router.push('/character')}
          accessibilityRole="button"
          accessibilityLabel="Ver personagem completo"
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <CharacterPortrait
            size={190}
            level={level.level}
            equipped={equipped}
            pet={pet?.species}
            petStyle={activePetStyle}
          />
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Text variant="heading">{displayName}</Text>
          <Pressable onPress={() => setEditing((value) => !value)} hitSlop={8} accessibilityLabel="Editar nome">
            <Text variant="caption" color={colors.textMuted}>editar</Text>
          </Pressable>
        </View>
        <Text variant="caption" color={colors.textMuted}>
          Nível {String(level.level).padStart(2, '0')} · {evolutionaryTitle}
        </Text>
        <View style={{ width: '100%', marginTop: 12, gap: 6 }}>
          <ProgressBar progress={level.progress} height={3} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" color={colors.textMuted}>{level.xpIntoLevel} / {level.xpForNextLevel} XP</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <CoinGlyph size={11} />
              <Text variant="caption" color={colors.textSecondary}>{coins}</Text>
            </View>
          </View>
        </View>
        {editing ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'flex-end' }}>
            <Field value={name} onChangeText={setName} placeholder="Seu nome" containerStyle={{ flex: 1 }} maxLength={40} />
            <Button
              label="Salvar"
              size="sm"
              onPress={() => {
                setDisplayName(name);
                setEditing(false);
                showToast('Nome atualizado.');
              }}
              style={{ height: 46 }}
            />
          </View>
        ) : null}
      </View>

      <View style={{ marginTop: space.xxl, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="micro" color={colors.textMuted}>EQUIPAMENTOS</Text>
          <Pressable onPress={() => router.push('/shop')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <ShoppingBag size={12} color={colors.textMuted} />
            <Text variant="caption" color={colors.textMuted}>Loja</Text>
          </Pressable>
        </View>
        {equipmentOwned.length === 0 ? (
          <Text variant="caption" color={colors.textMuted}>Compre um item na loja para equipar.</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {equipmentOwned.map((item) => {
              const definition = EQUIPMENT_BY_ID[item.itemId];
              if (!definition) return null;
              return (
                <Pressable
                  key={item.itemId}
                  onPress={() => equipItem(item.itemId, definition.slot)}
                  accessibilityRole="button"
                  accessibilityLabel={`Equipar ${definition.name}`}
                  style={[styles.item, { borderColor: item.equipped ? colors.text : colors.line }]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text variant="caption" color={colors.textMuted}>{definition.slot}</Text>
                    {item.equipped ? <Check size={12} color={colors.text} /> : null}
                  </View>
                  <Text variant="small" numberOfLines={2}>{definition.name}</Text>
                  <RarityBadge rarity={definition.rarity} />
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View style={{ marginTop: space.xxl, gap: 10 }}>
        <Text variant="micro" color={colors.textMuted}>MASCOTES</Text>
        {petsOwned.length === 0 ? (
          <Text variant="caption" color={colors.textMuted}>Nenhuma mascote ainda.</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {petsOwned.map((item) => {
              const definition = PET_BY_ID[item.itemId];
              if (!definition) return null;
              return (
                <Pressable
                  key={item.itemId}
                  onPress={() => activatePet(item.itemId)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ativar ${definition.name}`}
                  style={[styles.item, { width: 110, alignItems: 'center', borderColor: item.equipped ? colors.text : colors.line }]}
                >
                  <PetGlyph species={definition.species} rarity={definition.rarity} size={40} />
                  <Text variant="caption" color={item.equipped ? colors.text : colors.textMuted} numberOfLines={1}>{definition.name}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View style={{ marginTop: space.xxl, gap: 12 }}>
        <Text variant="micro" color={colors.textMuted}>ÁRVORE DE CONHECIMENTO</Text>
        {topBranches.map((item) => (
          <View key={item.categoryId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: item.level > 1 ? colors.text : colors.lineStrong }} />
            <Text variant="small" style={{ flex: 1 }}>{branchLabel(item.categoryId)}</Text>
            <Text variant="caption" color={colors.textMuted}>Nível {item.level} · {levelLabel(item.level)}</Text>
          </View>
        ))}
        <Pressable onPress={() => router.navigate('/progress')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text variant="caption" color={colors.textMuted}>Ver árvore completa</Text>
          <ChevronRight size={12} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={{ marginTop: space.xxl, gap: 10 }}>
        <Text variant="micro" color={colors.textMuted}>CONQUISTAS</Text>
        {ACHIEVEMENTS.map((achievement) => {
          const earned = achievement.earned(stats);
          return (
            <View key={achievement.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
              <View style={[styles.medal, { borderColor: earned ? colors.textSecondary : colors.line }]}>
                {earned ? <Check size={12} color={colors.textSecondary} /> : <Lock size={11} color={colors.textMuted} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="small" color={earned ? colors.text : colors.textMuted}>{achievement.title}</Text>
                <Text variant="caption" color={colors.textMuted}>{achievement.description}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={{ marginTop: space.xxl }}>
        <Text variant="micro" color={colors.textMuted} style={{ marginBottom: 6 }}>ATALHOS</Text>
        {[
          { label: 'Ver inventário', route: '/inventory' as const },
          { label: 'Gerenciar mascotes', route: '/pets' as const },
          { label: 'Histórico de evolução', route: '/evolution' as const },
          { label: 'Análise de evolução', route: '/analytics' as const },
        ].map((link, index) => (
          <Pressable
            key={link.route}
            onPress={() => router.push(link.route)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.quietLink,
              index === 0 ? { borderTopWidth: 1, borderTopColor: colors.line } : null,
              { opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Text variant="small" color={colors.textSecondary}>{link.label}</Text>
            <ChevronRight size={14} color={colors.textMuted} />
          </Pressable>
        ))}
      </View>

      <View style={{ marginTop: space.xxl, gap: 8 }}>
        <Button label="Missões" variant="secondary" fullWidth icon={<Swords size={15} color={colors.text} />} onPress={() => router.push('/missions')} />
        <Button label="Loja" variant="secondary" fullWidth icon={<ShoppingBag size={15} color={colors.text} />} onPress={() => router.push('/shop')} />
        <Button label="Configurações e privacidade" variant="ghost" fullWidth onPress={() => router.push('/settings')} />
      </View>
    </Screen>
  );
}

const styles = {
  item: {
    width: '48%' as const,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 10,
    gap: 6,
    backgroundColor: colors.surface,
    minHeight: 76,
  },
  medal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  quietLink: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
};
