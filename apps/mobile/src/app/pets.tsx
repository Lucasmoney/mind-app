import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Lock } from 'lucide-react-native';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { EquipmentGlyph } from '@/components/content/EquipmentGlyph';
import { PetGlyph } from '@/components/content/PetGlyph';
import { EGG_BY_ID, PETS, PET_BY_ID, PET_STYLES } from '@/data/demo/rpg';
import { useEconomyStore } from '@/state/economy';
import { useProfileStore } from '@/state/profile';
import { useUiStore } from '@/state/ui';

export default function PetsScreen() {
  const router = useRouter();
  const activePetId = useProfileStore((state) => state.activePetId);
  const inventory = useEconomyStore((state) => state.inventory);
  const petStyles = useEconomyStore((state) => state.petStyles);
  const activatePet = useEconomyStore((state) => state.activatePet);
  const deactivatePet = useEconomyStore((state) => state.deactivatePet);
  const setPetStyle = useEconomyStore((state) => state.setPetStyle);
  const hatchEgg = useEconomyStore((state) => state.hatchEgg);
  const showToast = useUiStore((state) => state.showToast);

  const activePet = activePetId ? PET_BY_ID[activePetId] : undefined;
  const currentStyleId = activePetId ? petStyles[activePetId] ?? 'classic' : 'classic';

  const ownedEggEntries = useMemo(
    () => inventory.filter((entry) => entry.kind === 'egg' && entry.quantity > 0),
    [inventory],
  );

  const ownedPetIds = useMemo(
    () =>
      new Set(
        inventory
          .filter((entry) => entry.kind === 'pet' && entry.quantity > 0)
          .map((entry) => entry.itemId),
      ),
    [inventory],
  );

  const unlockedPets = useMemo(
    () => PETS.filter((pet) => ownedPetIds.has(pet.id)),
    [ownedPetIds],
  );

  const lockedPets = useMemo(
    () => PETS.filter((pet) => !ownedPetIds.has(pet.id)),
    [ownedPetIds],
  );

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="subheading">Mascotes</Text>
        <Pressable onPress={() => router.push('/shop')} hitSlop={10} accessibilityRole="button">
          <Text variant="caption" color={colors.textSecondary}>
            Loja
          </Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          MASCOTE ATIVA
        </Text>

        {activePet && activePetId ? (
          <View style={styles.showcaseCard}>
            <View style={styles.showcaseTop}>
              <View style={styles.petGlyphWrap}>
                <PetGlyph species={activePet.species} rarity={activePet.rarity} size={68} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Text variant="heading">{activePet.name}</Text>
                  <RarityBadge rarity={activePet.rarity} />
                </View>
                <Text variant="caption" color={colors.textSecondary}>
                  {activePet.description}
                </Text>
                <View style={{ marginTop: 2 }}>
                  <Button
                    label="Remover ativa"
                    size="sm"
                    variant="secondary"
                    onPress={() => {
                      deactivatePet();
                      showToast('Mascote removida do retrato.');
                    }}
                  />
                </View>
              </View>
            </View>

            <View style={styles.styleBox}>
              <Text variant="micro" color={colors.textMuted}>
                PERSONALIZAÇÃO DISCRETA
              </Text>
              <View style={styles.styleChips}>
                {PET_STYLES.map((style) => (
                  <Chip
                    key={style.id}
                    label={style.label}
                    selected={currentStyleId === style.id}
                    onPress={() => {
                      setPetStyle(activePetId, style.id);
                      showToast(`Estilo "${style.label}" aplicado.`);
                    }}
                  />
                ))}
              </View>
              <Text variant="caption" color={colors.textMuted}>
                {PET_STYLES.find((s) => s.id === currentStyleId)?.description ?? ''}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text variant="small" color={colors.textSecondary}>
              Nenhuma mascote ativa no momento.
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              Ative uma mascote desbloqueada abaixo ou adquira uma na loja.
            </Text>
          </View>
        )}
      </View>

      {ownedEggEntries.length > 0 ? (
        <View style={styles.section}>
          <Text variant="micro" color={colors.textMuted}>
            OVOS NO INVENTÁRIO
          </Text>
          <View style={{ gap: 10 }}>
            {ownedEggEntries.map((entry) => {
              const egg = EGG_BY_ID[entry.itemId];
              if (!egg) return null;
              return (
                <View key={entry.itemId} style={styles.rowCard}>
                  <View style={styles.eggGlyphWrap}>
                    <EquipmentGlyph artKey="egg" rarity={egg.rarity} size={42} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text variant="small" style={{ fontFamily: fonts.medium }}>
                        {egg.name}
                      </Text>
                      <RarityBadge rarity={egg.rarity} />
                      {entry.quantity > 1 ? (
                        <Text variant="caption" color={colors.textMuted}>
                          x{entry.quantity}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="caption" color={colors.textMuted}>
                      {egg.description}
                    </Text>
                  </View>
                  <Button
                    label="Chocar ovo"
                    size="sm"
                    onPress={() => {
                      const outcome = hatchEgg(entry.itemId);
                      showToast(
                        outcome.message ?? (outcome.ok ? 'Ovo chocado.' : 'Não foi possível chocar.'),
                        outcome.ok ? 'reward' : 'error',
                      );
                    }}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          MASCOTES DESBLOQUEADAS ({unlockedPets.length})
        </Text>
        {unlockedPets.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text variant="caption" color={colors.textMuted}>
              Você ainda não possui mascotes desbloqueadas.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {unlockedPets.map((pet) => {
              const isActive = activePetId === pet.id;
              return (
                <View
                  key={pet.id}
                  style={[
                    styles.rowCard,
                    { borderColor: isActive ? colors.textSecondary : colors.line },
                  ]}
                >
                  <PetGlyph species={pet.species} rarity={pet.rarity} size={48} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text variant="small" style={{ fontFamily: fonts.medium }}>
                        {pet.name}
                      </Text>
                      <RarityBadge rarity={pet.rarity} />
                    </View>
                    <Text variant="caption" color={colors.textMuted}>
                      {pet.description}
                    </Text>
                  </View>
                  {isActive ? (
                    <Button
                      label="Ativa"
                      size="sm"
                      variant="secondary"
                      disabled
                      icon={<Check size={13} color={colors.text} strokeWidth={1.6} />}
                    />
                  ) : (
                    <Button
                      label="Ativar"
                      size="sm"
                      onPress={() => {
                        activatePet(pet.id);
                        showToast(`${pet.name} ativada.`);
                      }}
                    />
                  )}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {lockedPets.length > 0 ? (
        <View style={styles.section}>
          <Text variant="micro" color={colors.textMuted}>
            DISPONÍVEIS NA LOJA ({lockedPets.length})
          </Text>
          <View style={{ gap: 10 }}>
            {lockedPets.map((pet) => (
              <View key={pet.id} style={[styles.rowCard, { opacity: 0.78 }]}>
                <PetGlyph species={pet.species} rarity={pet.rarity} size={48} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text variant="small" style={{ fontFamily: fonts.medium }}>
                      {pet.name}
                    </Text>
                    <RarityBadge rarity={pet.rarity} />
                  </View>
                  <Text variant="caption" color={colors.textMuted}>
                    {pet.description}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Lock size={11} color={colors.textMuted} strokeWidth={1.5} />
                      <Text variant="caption" color={colors.textMuted}>
                        Bloqueada
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <CoinGlyph size={10} />
                      <Text variant="caption" color={colors.textSecondary}>
                        {pet.priceCoins} moedas
                      </Text>
                    </View>
                  </View>
                </View>
                <Button
                  label="Ir à loja"
                  size="sm"
                  variant="secondary"
                  onPress={() => router.push('/shop')}
                />
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    marginTop: space.xxl,
    gap: 12,
  },
  showcaseCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: space.lg,
  },
  showcaseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  petGlyphWrap: {
    width: 82,
    height: 82,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  styleBox: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: space.md,
    gap: 8,
  },
  styleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptyCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: 4,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.md,
  },
  eggGlyphWrap: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
