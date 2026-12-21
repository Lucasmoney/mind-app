import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Lock } from 'lucide-react-native';
import { levelFromXp, type EquipmentSlot } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Chip } from '@/components/ui/Chip';
import { Button } from '@/components/ui/Button';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { EquipmentGlyph } from '@/components/content/EquipmentGlyph';
import { EQUIPMENT, SLOT_LABELS } from '@/data/demo/rpg';
import { useEconomyStore } from '@/state/economy';
import { useProfileStore } from '@/state/profile';
import { useUiStore } from '@/state/ui';

type FilterId = 'all' | EquipmentSlot;

const FILTER_OPTIONS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'cape', label: SLOT_LABELS.cape },
  { id: 'weapon', label: SLOT_LABELS.weapon },
  { id: 'amulet', label: SLOT_LABELS.amulet },
  { id: 'book', label: SLOT_LABELS.book },
  { id: 'accessory', label: SLOT_LABELS.accessory },
  { id: 'special', label: SLOT_LABELS.special },
  { id: 'armor', label: SLOT_LABELS.armor },
  { id: 'head', label: SLOT_LABELS.head },
  { id: 'shield', label: SLOT_LABELS.shield },
  { id: 'ring', label: SLOT_LABELS.ring },
];

export default function InventoryScreen() {
  const router = useRouter();
  const coins = useEconomyStore((state) => state.economy.coins);
  const xp = useEconomyStore((state) => state.economy.xp);
  const inventory = useEconomyStore((state) => state.inventory);
  const equipItem = useEconomyStore((state) => state.equipItem);
  const unequipSlot = useEconomyStore((state) => state.unequipSlot);
  const equipped = useProfileStore((state) => state.equipped);
  const showToast = useUiStore((state) => state.showToast);

  const [filter, setFilter] = useState<FilterId>('all');

  const level = useMemo(() => levelFromXp(xp).level, [xp]);
  const ownedIds = useMemo(
    () =>
      new Set(
        inventory
          .filter((entry) => entry.kind === 'equipment' && entry.quantity > 0)
          .map((entry) => entry.itemId),
      ),
    [inventory],
  );

  const items = useMemo(() => {
    const filtered =
      filter === 'all' ? EQUIPMENT : EQUIPMENT.filter((item) => item.slot === filter);
    return [...filtered].sort((a, b) => {
      const aOwned = ownedIds.has(a.id) ? 0 : 1;
      const bOwned = ownedIds.has(b.id) ? 0 : 1;
      if (aOwned !== bOwned) return aOwned - bOwned;
      return (a.minLevel ?? 1) - (b.minLevel ?? 1);
    });
  }, [filter, ownedIds]);

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={styles.header}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="subheading">Inventário</Text>
        <View style={styles.coinRow}>
          <CoinGlyph size={13} />
          <Text variant="caption" color={colors.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
            {coins}
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipScroll}
        style={{ marginTop: space.md }}
      >
        {FILTER_OPTIONS.map((option) => (
          <Chip
            key={option.id}
            label={option.label}
            selected={filter === option.id}
            onPress={() => setFilter(option.id)}
          />
        ))}
      </ScrollView>

      <View style={styles.list}>
        {items.map((item) => {
          const isOwned = ownedIds.has(item.id);
          const isEquipped = isOwned && equipped[item.slot] === item.id;
          const minLevel = item.minLevel ?? 1;
          const meetsLevel = level >= minLevel;
          const isLegendary = item.rarity === 'legendary';

          const statusLabel = isEquipped
            ? 'Equipado'
            : isOwned
              ? 'Adquirido'
              : 'Bloqueado';

          return (
            <View
              key={item.id}
              style={[
                styles.card,
                {
                  borderColor: isEquipped
                    ? colors.textSecondary
                    : isLegendary && isOwned
                      ? colors.goldDim
                      : colors.line,
                  opacity: isOwned ? 1 : 0.78,
                },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.glyphBox}>
                  <EquipmentGlyph
                    artKey={item.artKey}
                    slot={item.slot}
                    rarity={item.rarity}
                    size={48}
                  />
                </View>

                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.titleRow}>
                    <Text variant="small" style={{ fontFamily: fonts.medium, flex: 1 }}>
                      {item.name}
                    </Text>
                    <RarityBadge rarity={item.rarity} />
                  </View>

                  <View style={styles.metaRow}>
                    <Text variant="micro" color={colors.textMuted}>
                      {SLOT_LABELS[item.slot].toUpperCase()}
                    </Text>
                    <Text variant="caption" color={colors.textMuted}>
                      ·
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      {isEquipped ? (
                        <Check size={11} color={colors.text} strokeWidth={1.6} />
                      ) : !isOwned ? (
                        <Lock size={11} color={colors.textMuted} strokeWidth={1.5} />
                      ) : null}
                      <Text
                        variant="caption"
                        color={isEquipped ? colors.text : isOwned ? colors.textSecondary : colors.textMuted}
                      >
                        {statusLabel}
                      </Text>
                    </View>
                  </View>

                  <Text variant="caption" color={colors.textSecondary}>
                    {item.description}
                  </Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={{ flex: 1, gap: 2 }}>
                  {item.unlockCondition ? (
                    <Text variant="caption" color={colors.textMuted}>
                      {item.unlockCondition}
                    </Text>
                  ) : null}
                  {item.minLevel ? (
                    <Text
                      variant="caption"
                      color={meetsLevel ? colors.textMuted : colors.textSecondary}
                    >
                      Nível mínimo: {minLevel} {meetsLevel ? '· Atingido' : `· Seu nível: ${level}`}
                    </Text>
                  ) : null}
                  {!isOwned ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <CoinGlyph size={10} />
                      <Text variant="caption" color={colors.textSecondary}>
                        {item.priceCoins} moedas
                      </Text>
                    </View>
                  ) : null}
                </View>

                {isOwned ? (
                  isEquipped ? (
                    <Button
                      label="Desequipar"
                      size="sm"
                      variant="secondary"
                      onPress={() => {
                        unequipSlot(item.slot);
                        showToast(`${item.name} desequipado.`);
                      }}
                    />
                  ) : (
                    <Button
                      label="Equipar"
                      size="sm"
                      disabled={!meetsLevel}
                      onPress={() => {
                        if (!meetsLevel) {
                          showToast(`Requer nível ${minLevel} para equipar.`, 'error');
                          return;
                        }
                        equipItem(item.id, item.slot);
                        showToast(`${item.name} equipado.`);
                      }}
                    />
                  )
                ) : (
                  <Button
                    label="Ver na loja"
                    size="sm"
                    variant="secondary"
                    onPress={() => router.push('/shop')}
                  />
                )}
              </View>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  coinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 40,
    justifyContent: 'flex-end',
  },
  chipScroll: {
    paddingHorizontal: 20,
    gap: 8,
  },
  list: {
    paddingHorizontal: 20,
    marginTop: space.xl,
    gap: 10,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.md,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  glyphBox: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
  },
});
