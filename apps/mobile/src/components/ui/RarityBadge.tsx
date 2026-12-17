import { StyleSheet, View } from 'react-native';
import { colors, fonts, radius } from '@/design/tokens';
import type { Rarity } from '@mind/core';
import { Text } from './Text';

const LABELS: Record<Rarity, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Lendário',
};

const COLORS: Record<Rarity, string> = {
  common: colors.textMuted,
  uncommon: colors.textSecondary,
  rare: colors.text,
  epic: colors.text,
  legendary: colors.gold,
};

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  return (
    <View
      style={[
        styles.badge,
        {
          borderColor: rarity === 'legendary' ? colors.goldDim : colors.lineStrong,
          borderStyle: rarity === 'epic' ? 'dashed' : 'solid',
        },
      ]}
    >
      <Text style={{ fontFamily: fonts.medium, fontSize: 9, letterSpacing: 1, color: COLORS[rarity] }}>
        {LABELS[rarity].toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
});
