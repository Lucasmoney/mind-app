import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, ShoppingBag } from 'lucide-react-native';
import {
  EVOLUTION_TITLES,
  characterStageForLevel,
  evolutionTierForLevel,
  levelFromXp,
  titleForLevel,
  type EquipmentSlot,
} from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { Sheet } from '@/components/ui/Sheet';
import { CharacterPortrait } from '@/components/content/CharacterPortrait';
import { EquipmentGlyph } from '@/components/content/EquipmentGlyph';
import { PetGlyph } from '@/components/content/PetGlyph';
import { EQUIPMENT_BY_ID, PET_BY_ID, PET_STYLES, SLOT_LABELS } from '@/data/demo/rpg';
import { useEconomyStore } from '@/state/economy';
import { useProfileStore } from '@/state/profile';
import { useUiStore } from '@/state/ui';

const EQUIP_SLOTS: EquipmentSlot[] = [
  'cape',
  'weapon',
  'amulet',
  'book',
  'accessory',
  'special',
  'head',
  'armor',
  'shield',
  'ring',
];

export default function CharacterScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const equipped = useProfileStore((state) => state.equipped);
  const activePetId = useProfileStore((state) => state.activePetId);

  const xp = useEconomyStore((state) => state.economy.xp);
  const inventory = useEconomyStore((state) => state.inventory);
  const petStyles = useEconomyStore((state) => state.petStyles);
  const equipItem = useEconomyStore((state) => state.equipItem);
  const unequipSlot = useEconomyStore((state) => state.unequipSlot);
  const showToast = useUiStore((state) => state.showToast);

  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot | null>(null);

  const level = useMemo(() => levelFromXp(xp), [xp]);
  const stage = characterStageForLevel(level.level);
  const currentTier = evolutionTierForLevel(level.level);
  const nextTier = EVOLUTION_TITLES.find((tier) => tier.minLevel > level.level);
  const title = titleForLevel(level.level);

  const pet = activePetId ? PET_BY_ID[activePetId] : undefined;
  const activePetStyleId = activePetId ? petStyles[activePetId] ?? 'classic' : 'classic';
  const activePetStyle = PET_STYLES.find((style) => style.id === activePetStyleId) ?? PET_STYLES[0];

  const ownedForSlot = useMemo(() => {
    if (!selectedSlot) return [];
    return inventory.filter((entry) => {
      if (entry.kind !== 'equipment' || entry.quantity <= 0) return false;
      const def = EQUIPMENT_BY_ID[entry.itemId];
      return (entry.slot ?? def?.slot) === selectedSlot;
    });
  }, [inventory, selectedSlot]);

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="subheading">Personagem</Text>
        <Pressable onPress={() => router.push('/inventory')} hitSlop={10} accessibilityRole="button">
          <Text variant="caption" color={colors.textSecondary}>
            Inventário
          </Text>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <CharacterPortrait
          size={230}
          level={level.level}
          equipped={equipped}
          pet={pet?.species}
          petStyle={activePetId ? petStyles[activePetId] : undefined}
        />

        <Text variant="heading" style={{ marginTop: space.sm }}>
          {displayName}
        </Text>
        <Text variant="small" color={colors.textSecondary}>
          Nível {String(level.level).padStart(2, '0')} · {title}
        </Text>

        <View style={styles.stageBox}>
          <View style={styles.stageHeader}>
            <Text variant="micro" color={colors.textMuted}>
              ESTÁGIO VISUAL {stage}/5
            </Text>
            {nextTier ? (
              <Text variant="caption" color={colors.textMuted}>
                Próximo: Nível {nextTier.minLevel} · {nextTier.title}
              </Text>
            ) : (
              <Text variant="caption" color={colors.gold}>
                Marco máximo
              </Text>
            )}
          </View>
          <Text variant="caption" color={colors.textSecondary}>
            {currentTier.description}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            EQUIPAMENTOS ATIVOS
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            Toque para equipar
          </Text>
        </View>

        <View style={styles.slotGrid}>
          {EQUIP_SLOTS.map((slot) => {
            const equippedId = equipped[slot];
            const item = equippedId ? EQUIPMENT_BY_ID[equippedId] : undefined;
            const isLegendary = item?.rarity === 'legendary';

            return (
              <Pressable
                key={slot}
                onPress={() => setSelectedSlot(slot)}
                accessibilityRole="button"
                accessibilityLabel={`${SLOT_LABELS[slot]}: ${item ? item.name : 'Slot vazio'}`}
                style={({ pressed }) => [
                  styles.slotCard,
                  {
                    borderColor: isLegendary ? colors.goldDim : item ? colors.lineStrong : colors.line,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <View style={styles.slotTop}>
                  <Text variant="micro" color={colors.textMuted}>
                    {SLOT_LABELS[slot].toUpperCase()}
                  </Text>
                  {item ? <RarityBadge rarity={item.rarity} /> : null}
                </View>

                {item ? (
                  <View style={styles.slotItemRow}>
                    <EquipmentGlyph
                      artKey={item.artKey}
                      slot={item.slot}
                      rarity={item.rarity}
                      size={36}
                    />
                    <Text variant="caption" color={colors.text} numberOfLines={2} style={{ flex: 1 }}>
                      {item.name}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.emptySlot}>
                    <Text variant="caption" color={colors.textMuted}>
                      Slot vazio
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="micro" color={colors.textMuted}>
            MASCOTE ATIVA
          </Text>
          <Pressable onPress={() => router.push('/pets')} hitSlop={8} accessibilityRole="button">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text variant="caption" color={colors.textSecondary}>
                Trocar ou personalizar
              </Text>
              <ChevronRight size={13} color={colors.textSecondary} />
            </View>
          </Pressable>
        </View>

        {pet ? (
          <Pressable
            onPress={() => router.push('/pets')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.petCard, { opacity: pressed ? 0.75 : 1 }]}
          >
            <PetGlyph species={pet.species} rarity={pet.rarity} size={48} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="bodyStrong">{pet.name}</Text>
                <RarityBadge rarity={pet.rarity} />
              </View>
              <Text variant="caption" color={colors.textMuted}>
                Estilo: {activePetStyle?.label ?? 'Clássico'} · {activePetStyle?.description}
              </Text>
            </View>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => router.push('/pets')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.petCard, { opacity: pressed ? 0.75 : 1 }]}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="small" color={colors.textSecondary}>
                Nenhuma mascote ativa
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                Ative uma companheira de vigília ou choque um ovo no inventário.
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.footer}>
        <Button
          label="Ver inventário completo"
          variant="secondary"
          fullWidth
          onPress={() => router.push('/inventory')}
        />
        <Button
          label="Ir para a loja"
          variant="ghost"
          fullWidth
          icon={<ShoppingBag size={15} color={colors.textMuted} strokeWidth={1.5} />}
          onPress={() => router.push('/shop')}
        />
      </View>

      <Sheet
        visible={Boolean(selectedSlot)}
        onClose={() => setSelectedSlot(null)}
        title={selectedSlot ? SLOT_LABELS[selectedSlot] : 'Equipamento'}
      >
        <View style={{ gap: 12 }}>
          {ownedForSlot.length === 0 ? (
            <View style={styles.sheetEmpty}>
              <Text variant="small" color={colors.textSecondary} align="center">
                Nenhum item adquirido para este slot.
              </Text>
              <Text variant="caption" color={colors.textMuted} align="center">
                Adquira equipamentos na loja usando moedas ganhas em estudo ativo.
              </Text>
            </View>
          ) : (
            ownedForSlot.map((entry) => {
              const def = EQUIPMENT_BY_ID[entry.itemId];
              if (!def || !selectedSlot) return null;
              const isEquipped = equipped[selectedSlot] === def.id;
              const minLevel = def.minLevel ?? 1;
              const lockedByLevel = level.level < minLevel;

              return (
                <View
                  key={def.id}
                  style={[
                    styles.sheetItem,
                    { borderColor: isEquipped ? colors.textSecondary : colors.line },
                  ]}
                >
                  <EquipmentGlyph artKey={def.artKey} slot={def.slot} rarity={def.rarity} size={44} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text variant="small" style={{ fontFamily: fonts.medium }}>
                        {def.name}
                      </Text>
                      <RarityBadge rarity={def.rarity} />
                    </View>
                    <Text variant="caption" color={colors.textMuted}>
                      {def.description}
                    </Text>
                    {lockedByLevel ? (
                      <Text variant="caption" color={colors.textMuted}>
                        Requer nível {minLevel} para equipar
                      </Text>
                    ) : null}
                  </View>
                  {isEquipped ? (
                    <Button
                      label="Desequipar"
                      size="sm"
                      variant="secondary"
                      icon={<Check size={13} color={colors.text} strokeWidth={1.6} />}
                      onPress={() => {
                        unequipSlot(selectedSlot);
                        showToast(`${def.name} desequipado.`);
                        setSelectedSlot(null);
                      }}
                    />
                  ) : (
                    <Button
                      label="Equipar"
                      size="sm"
                      disabled={lockedByLevel}
                      onPress={() => {
                        equipItem(def.id, selectedSlot);
                        showToast(`${def.name} equipado.`);
                        setSelectedSlot(null);
                      }}
                    />
                  )}
                </View>
              );
            })
          )}

          <Button
            label="Explorar na loja"
            variant="secondary"
            fullWidth
            icon={<ShoppingBag size={15} color={colors.text} strokeWidth={1.5} />}
            onPress={() => {
              setSelectedSlot(null);
              router.push('/shop');
            }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
    marginTop: space.sm,
    gap: 4,
  },
  stageBox: {
    width: '100%',
    marginTop: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.md,
    gap: 6,
  },
  stageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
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
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotCard: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: 10,
    gap: 8,
    minHeight: 84,
    justifyContent: 'space-between',
  },
  slotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  slotItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emptySlot: {
    paddingVertical: 6,
  },
  petCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.md,
  },
  footer: {
    marginTop: space.xxl,
    gap: 8,
  },
  sheetEmpty: {
    paddingVertical: space.xl,
    gap: 6,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: colors.black,
    padding: space.md,
  },
});
