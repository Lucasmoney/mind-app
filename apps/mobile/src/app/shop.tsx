import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Plus } from 'lucide-react-native';
import { levelFromXp, type EquipmentSlot, type InventoryEntry, type Rarity } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Segmented } from '@/components/ui/Segmented';
import { Chip } from '@/components/ui/Chip';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { EquipmentGlyph } from '@/components/content/EquipmentGlyph';
import { PetGlyph } from '@/components/content/PetGlyph';
import { COSMETICS, EGGS, EQUIPMENT, PETS, POTIONS } from '@/data/demo/rpg';
import { useEconomyStore } from '@/state/economy';
import { useUiStore } from '@/state/ui';
import { shortDate } from '@/lib/format';

type ShopFilterId =
  | 'all'
  | 'cape'
  | 'weapon'
  | 'amulet'
  | 'book'
  | 'accessory'
  | 'special'
  | 'pet'
  | 'egg'
  | 'cosmetic'
  | 'potion';

const FILTER_CHIPS: { id: ShopFilterId; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'cape', label: 'Capas' },
  { id: 'weapon', label: 'Armas' },
  { id: 'amulet', label: 'Amuletos' },
  { id: 'book', label: 'Livros' },
  { id: 'accessory', label: 'Acessórios' },
  { id: 'special', label: 'Especiais' },
  { id: 'pet', label: 'Mascotes' },
  { id: 'egg', label: 'Ovos' },
  { id: 'cosmetic', label: 'Cosméticos' },
  { id: 'potion', label: 'Poções' },
];

const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

interface ShopCatalogItem {
  id: string;
  name: string;
  description: string;
  priceCoins: number;
  rarity: Rarity;
  kind: InventoryEntry['kind'];
  slot?: EquipmentSlot;
  artKey?: string;
  species?: string;
  unlockCondition?: string;
  minLevel?: number;
  consumable?: boolean;
}

export default function ShopScreen() {
  const router = useRouter();
  const coins = useEconomyStore((state) => state.economy.coins);
  const xp = useEconomyStore((state) => state.economy.xp);
  const inventory = useEconomyStore((state) => state.inventory);
  const personalRewards = useEconomyStore((state) => state.personalRewards);
  const redeemed = useEconomyStore((state) => state.redeemed);
  const purchase = useEconomyStore((state) => state.purchase);
  const redeem = useEconomyStore((state) => state.redeemPersonalReward);
  const addPersonalReward = useEconomyStore((state) => state.addPersonalReward);
  const removePersonalReward = useEconomyStore((state) => state.removePersonalReward);
  const showToast = useUiStore((state) => state.showToast);

  const [tab, setTab] = useState('game');
  const [filter, setFilter] = useState<ShopFilterId>('all');
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState('100');
  const [formOpen, setFormOpen] = useState(false);

  const userLevel = useMemo(() => levelFromXp(xp).level, [xp]);

  const ownedQuantity = (id: string) =>
    inventory.find((item) => item.itemId === id)?.quantity ?? 0;

  const catalogItems = useMemo<ShopCatalogItem[]>(() => {
    const equipmentItems: ShopCatalogItem[] = [...EQUIPMENT]
      .sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity])
      .map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        priceCoins: item.priceCoins,
        rarity: item.rarity,
        kind: 'equipment',
        slot: item.slot,
        artKey: item.artKey,
        unlockCondition: item.unlockCondition,
        minLevel: item.minLevel,
      }));

    const petItems: ShopCatalogItem[] = PETS.map((pet) => ({
      id: pet.id,
      name: pet.name,
      description: pet.description,
      priceCoins: pet.priceCoins,
      rarity: pet.rarity,
      kind: 'pet',
      species: pet.species,
    }));

    const eggItems: ShopCatalogItem[] = EGGS.map((egg) => ({
      id: egg.id,
      name: egg.name,
      description: egg.description,
      priceCoins: egg.priceCoins,
      rarity: egg.rarity,
      kind: 'egg',
      artKey: egg.artKey,
      unlockCondition: 'Choque na tela de mascotes',
    }));

    const cosmeticItems: ShopCatalogItem[] = COSMETICS.map((cosmetic) => ({
      id: cosmetic.id,
      name: cosmetic.name,
      description: cosmetic.description,
      priceCoins: cosmetic.priceCoins,
      rarity: 'uncommon',
      kind: 'cosmetic',
      artKey: 'cosmetic',
    }));

    const potionItems: ShopCatalogItem[] = POTIONS.map((potion) => ({
      id: potion.id,
      name: potion.name,
      description: potion.description,
      priceCoins: potion.priceCoins,
      rarity: 'common',
      kind: 'potion',
      artKey: 'potion',
      consumable: true,
    }));

    return [...equipmentItems, ...petItems, ...eggItems, ...cosmeticItems, ...potionItems];
  }, []);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return catalogItems;
    if (filter === 'pet' || filter === 'egg' || filter === 'cosmetic' || filter === 'potion') {
      return catalogItems.filter((item) => item.kind === filter);
    }
    return catalogItems.filter((item) => item.kind === 'equipment' && item.slot === filter);
  }, [catalogItems, filter]);

  const buy = (item: ShopCatalogItem) => {
    if (item.minLevel && userLevel < item.minLevel) {
      const levelText = String(item.minLevel).padStart(2, '0');
      showToast(`Requer nível ${levelText}.`, 'error');
      return;
    }
    if (!item.consumable && ownedQuantity(item.id) > 0) {
      showToast('Você já possui este item.', 'error');
      return;
    }
    Alert.alert('Confirmar compra', `${item.name} por ${item.priceCoins} moedas?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Comprar',
        onPress: () => {
          const outcome = purchase({
            itemId: item.id,
            name: item.name,
            cost: item.priceCoins,
            kind: item.kind,
            ...(item.slot ? { slot: item.slot } : {}),
          });
          showToast(
            outcome.ok ? `${item.name} adquirido.` : outcome.message ?? 'Não foi possível comprar.',
            outcome.ok ? 'reward' : 'error',
          );
        },
      },
    ]);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable
            onPress={() => router.push('/inventory')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Abrir inventário"
          >
            <Text variant="caption" color={colors.textMuted}>Inventário</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <CoinGlyph size={13} />
            <Text variant="caption" color={colors.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
              {coins}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ marginTop: 8, gap: 6 }}>
        <Text variant="title">Loja</Text>
        <Text variant="small" color={colors.textMuted}>Adquira itens e recompensas reais.</Text>
      </View>

      <View style={{ marginTop: 16 }}>
        <Segmented
          options={[
            { id: 'game', label: 'Loja do Jogo' },
            { id: 'personal', label: 'Recompensas Pessoais' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'game' ? (
        <View style={{ gap: space.lg, marginTop: space.lg }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {FILTER_CHIPS.map((chip) => (
              <Chip
                key={chip.id}
                label={chip.label}
                selected={filter === chip.id}
                onPress={() => setFilter(chip.id)}
              />
            ))}
          </ScrollView>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {filteredItems.map((item) => {
              const qty = ownedQuantity(item.id);
              const isOwned = !item.consumable && qty > 0;
              const lockedByLevel = Boolean(item.minLevel && userLevel < item.minLevel);
              const levelLabel = item.minLevel
                ? `Requer nível ${String(item.minLevel).padStart(2, '0')}`
                : undefined;
              const conditionNote = lockedByLevel ? levelLabel : item.unlockCondition;
              const disabled = isOwned || lockedByLevel;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.card,
                    {
                      borderColor: item.rarity === 'legendary' ? colors.goldDim : colors.line,
                      opacity: lockedByLevel ? 0.68 : 1,
                    },
                  ]}
                >
                  <View style={styles.artBox}>
                    {item.kind === 'pet' && item.species ? (
                      <PetGlyph species={item.species} rarity={item.rarity} size={44} />
                    ) : (
                      <EquipmentGlyph
                        artKey={item.artKey}
                        slot={item.slot}
                        rarity={item.rarity}
                        size={44}
                      />
                    )}
                  </View>

                  <Text variant="small" numberOfLines={2} style={{ fontFamily: fonts.medium, minHeight: 36 }}>
                    {item.name}
                  </Text>

                  <Text variant="caption" color={colors.textMuted} numberOfLines={2} style={{ minHeight: 34 }}>
                    {item.description}
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <RarityBadge rarity={item.rarity} />
                    {item.consumable && qty > 0 ? (
                      <Text variant="micro" color={colors.textMuted}>x{qty}</Text>
                    ) : null}
                  </View>

                  {conditionNote ? (
                    <Text
                      variant="micro"
                      color={colors.textMuted}
                      numberOfLines={2}
                      style={{ letterSpacing: 0.2, minHeight: 26 }}
                    >
                      {conditionNote}
                    </Text>
                  ) : (
                    <View style={{ minHeight: 26 }} />
                  )}

                  <View style={styles.cardFooter}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <CoinGlyph size={10} />
                      <Text variant="caption" color={colors.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
                        {item.priceCoins}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => buy(item)}
                      disabled={disabled}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`Comprar ${item.name}`}
                    >
                      <Text
                        variant="caption"
                        color={disabled ? colors.textMuted : colors.text}
                        style={{ fontFamily: fonts.medium }}
                      >
                        {isOwned ? 'Possui' : lockedByLevel ? `Nível ${String(item.minLevel).padStart(2, '0')}` : 'Comprar'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={{ gap: 16, marginTop: space.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="micro" color={colors.textMuted}>SUAS RECOMPENSAS</Text>
            <Pressable
              onPress={() => setFormOpen((value) => !value)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Plus size={12} color={colors.textMuted} />
              <Text variant="caption" color={colors.textMuted}>Adicionar</Text>
            </Pressable>
          </View>

          {formOpen ? (
            <View
              style={{
                gap: 10,
                borderWidth: 1,
                borderColor: colors.line,
                borderRadius: radius.md,
                padding: 12,
                backgroundColor: colors.surface,
              }}
            >
              <Field value={title} onChangeText={setTitle} placeholder="Ex.: Assistir a um filme" maxLength={60} />
              <Field
                value={cost}
                onChangeText={setCost}
                placeholder="Custo em moedas"
                keyboardType="number-pad"
                maxLength={6}
              />
              <Button
                label="Salvar recompensa"
                size="sm"
                onPress={() => {
                  const value = Number(cost);
                  if (!title.trim() || !Number.isFinite(value) || value <= 0) return;
                  addPersonalReward(title, value);
                  setTitle('');
                  setFormOpen(false);
                  showToast('Recompensa criada.');
                }}
              />
            </View>
          ) : null}

          {personalRewards.map((reward) => (
            <View
              key={reward.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                borderBottomWidth: 1,
                borderBottomColor: colors.line,
                paddingVertical: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="small">{reward.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <CoinGlyph size={9} />
                  <Text variant="caption" color={colors.textMuted}>{reward.costCoins} moedas</Text>
                </View>
              </View>
              <Pressable
                onPress={() => removePersonalReward(reward.id)}
                hitSlop={8}
                accessibilityLabel="Remover recompensa"
              >
                <Text variant="caption" color={colors.textMuted}>remover</Text>
              </Pressable>
              <Button
                label="Resgatar"
                size="sm"
                variant="secondary"
                onPress={() =>
                  Alert.alert('Resgatar recompensa', `${reward.title} por ${reward.costCoins} moedas?`, [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Resgatar',
                      onPress: () => {
                        const outcome = redeem(reward.id);
                        showToast(
                          outcome.ok ? 'Recompensa resgatada. Aproveite.' : outcome.message ?? 'Falha ao resgatar.',
                          outcome.ok ? 'reward' : 'error',
                        );
                      },
                    },
                  ])
                }
              />
            </View>
          ))}

          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>HISTÓRICO DE RESGATES</Text>
            {redeemed.length === 0 ? (
              <Text variant="caption" color={colors.textMuted}>Nada resgatado ainda.</Text>
            ) : (
              redeemed.map((item) => (
                <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="caption" color={colors.textMuted}>{item.rewardTitle}</Text>
                  <Text variant="caption" color={colors.textMuted}>{shortDate(item.redeemedAt)}</Text>
                </View>
              ))
            )}
          </View>

          <Text variant="caption" color={colors.textMuted}>
            Recompensas pessoais não movimentam dinheiro real. O resgate só registra que você cumpriu o combinado consigo.
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = {
  card: {
    width: '48%' as const,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    gap: 6,
    backgroundColor: colors.surface,
  },
  artBox: {
    height: 52,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  cardFooter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
    marginTop: 2,
  },
};
