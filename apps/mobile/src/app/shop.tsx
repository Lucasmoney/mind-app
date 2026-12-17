import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Circle,
  Crown,
  FlaskConical,
  Gem,
  Palette,
  Plus,
  Shield,
  Shirt,
  Sword,
  Wind,
} from 'lucide-react-native';
import type { EquipmentSlot, Rarity } from '@mind/core';
import { colors, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Segmented } from '@/components/ui/Segmented';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { PetGlyph } from '@/components/content/PetGlyph';
import { COSMETICS, EQUIPMENT, PETS, POTIONS } from '@/data/demo/rpg';
import { useEconomyStore } from '@/state/economy';
import { useUiStore } from '@/state/ui';
import { shortDate } from '@/lib/format';

function slotIcon(slot: string) {
  const size = 22;
  const color = colors.textSecondary;
  switch (slot) {
    case 'head':
      return <Crown size={size} color={color} strokeWidth={1.3} />;
    case 'armor':
      return <Shirt size={size} color={color} strokeWidth={1.3} />;
    case 'cape':
      return <Wind size={size} color={color} strokeWidth={1.3} />;
    case 'weapon':
      return <Sword size={size} color={color} strokeWidth={1.3} />;
    case 'shield':
      return <Shield size={size} color={color} strokeWidth={1.3} />;
    case 'ring':
      return <Circle size={size} color={color} strokeWidth={1.3} />;
    default:
      return <Gem size={size} color={color} strokeWidth={1.3} />;
  }
}

const RARITY_ORDER: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

export default function ShopScreen() {
  const router = useRouter();
  const coins = useEconomyStore((state) => state.economy.coins);
  const inventory = useEconomyStore((state) => state.inventory);
  const personalRewards = useEconomyStore((state) => state.personalRewards);
  const redeemed = useEconomyStore((state) => state.redeemed);
  const purchase = useEconomyStore((state) => state.purchase);
  const redeem = useEconomyStore((state) => state.redeemPersonalReward);
  const addPersonalReward = useEconomyStore((state) => state.addPersonalReward);
  const removePersonalReward = useEconomyStore((state) => state.removePersonalReward);
  const showToast = useUiStore((state) => state.showToast);

  const [tab, setTab] = useState('game');
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState('100');
  const [formOpen, setFormOpen] = useState(false);

  const owned = (id: string) => inventory.some((item) => item.itemId === id);

  const buy = (input: { id: string; name: string; cost: number; kind: 'equipment' | 'pet' | 'potion' | 'cosmetic'; slot?: EquipmentSlot }) => {
    Alert.alert('Confirmar compra', `${input.name} por ${input.cost} moedas?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Comprar',
        onPress: () => {
          const outcome = purchase({ itemId: input.id, name: input.name, cost: input.cost, kind: input.kind, ...(input.slot ? { slot: input.slot } : {}) });
          showToast(outcome.ok ? `${input.name} adquirido.` : outcome.message ?? 'Não foi possível comprar.', outcome.ok ? 'reward' : 'error');
        },
      },
    ]);
  };

  const sortedEquipment = [...EQUIPMENT].sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <CoinGlyph size={13} />
          <Text variant="caption" color={colors.textSecondary}>{coins}</Text>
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
        <View style={{ gap: space.xxl, marginTop: space.xl }}>
          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>EQUIPAMENTOS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {sortedEquipment.map((item) => {
                const has = owned(item.id);
                return (
                  <View key={item.id} style={styles.card}>
                    <View style={{ height: 40, justifyContent: 'center' }}>{slotIcon(item.slot)}</View>
                    <Text variant="small" numberOfLines={2} style={{ minHeight: 36 }}>{item.name}</Text>
                    <RarityBadge rarity={item.rarity} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <CoinGlyph size={10} />
                        <Text variant="caption" color={colors.textSecondary}>{item.priceCoins}</Text>
                      </View>
                      <Pressable
                        onPress={() => buy({ id: item.id, name: item.name, cost: item.priceCoins, kind: 'equipment', slot: item.slot })}
                        disabled={has}
                        accessibilityRole="button"
                        accessibilityLabel={`Comprar ${item.name}`}
                      >
                        <Text variant="caption" color={has ? colors.textMuted : colors.text}>{has ? 'Possui' : 'Comprar'}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>MASCOTES</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PETS.map((pet) => {
                const has = owned(pet.id);
                return (
                  <View key={pet.id} style={[styles.card, { alignItems: 'center' }]}>
                    <PetGlyph species={pet.species} rarity={pet.rarity} size={44} />
                    <Text variant="caption" numberOfLines={1}>{pet.name}</Text>
                    <RarityBadge rarity={pet.rarity} />
                    <Pressable
                      onPress={() => buy({ id: pet.id, name: pet.name, cost: pet.priceCoins, kind: 'pet' })}
                      disabled={has}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}
                    >
                      <CoinGlyph size={10} />
                      <Text variant="caption" color={has ? colors.textMuted : colors.text}>{has ? 'Possui' : pet.priceCoins}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>POÇÕES E COSMÉTICOS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {POTIONS.map((item) => (
                <View key={item.id} style={styles.card}>
                  <FlaskConical size={22} color={colors.textSecondary} strokeWidth={1.3} />
                  <Text variant="caption" numberOfLines={2}>{item.name}</Text>
                  <Pressable onPress={() => buy({ id: item.id, name: item.name, cost: item.priceCoins, kind: 'potion' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <CoinGlyph size={10} />
                    <Text variant="caption">{item.priceCoins}</Text>
                  </Pressable>
                </View>
              ))}
              {COSMETICS.map((item) => (
                <View key={item.id} style={styles.card}>
                  <Palette size={22} color={colors.textSecondary} strokeWidth={1.3} />
                  <Text variant="caption" numberOfLines={2}>{item.name}</Text>
                  <Pressable onPress={() => buy({ id: item.id, name: item.name, cost: item.priceCoins, kind: 'cosmetic' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <CoinGlyph size={10} />
                    <Text variant="caption">{item.priceCoins}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : (
        <View style={{ gap: 16, marginTop: space.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="micro" color={colors.textMuted}>SUAS RECOMPENSAS</Text>
            <Pressable onPress={() => setFormOpen((value) => !value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Plus size={12} color={colors.textMuted} />
              <Text variant="caption" color={colors.textMuted}>Adicionar</Text>
            </Pressable>
          </View>

          {formOpen ? (
            <View style={{ gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12 }}>
              <Field value={title} onChangeText={setTitle} placeholder="Ex.: Assistir a um filme" maxLength={60} />
              <Field value={cost} onChangeText={setCost} placeholder="Custo em moedas" keyboardType="number-pad" maxLength={6} />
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
            <View key={reward.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 10 }}>
              <View style={{ flex: 1 }}>
                <Text variant="small">{reward.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <CoinGlyph size={9} />
                  <Text variant="caption" color={colors.textMuted}>{reward.costCoins} moedas</Text>
                </View>
              </View>
              <Pressable onPress={() => removePersonalReward(reward.id)} hitSlop={8} accessibilityLabel="Remover recompensa">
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
                        showToast(outcome.ok ? 'Recompensa resgatada. Aproveite.' : outcome.message ?? 'Falha ao resgatar.', outcome.ok ? 'reward' : 'error');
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
    padding: 10,
    gap: 5,
    backgroundColor: colors.surface,
  },
};
