import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { layout } from '@/design/tokens';
import { Logo } from './Logo';
import { CoinPill } from './CoinPill';
import { Avatar } from './Avatar';
import { Text } from './Text';

interface AppHeaderProps {
  coins: number;
  displayName: string;
  onProfile: () => void;
  brand?: boolean;
  title?: string;
  right?: React.ReactNode;
}

export function AppHeader({ coins, displayName, onProfile, brand, title, right }: AppHeaderProps) {
  return (
    <View style={styles.row}>
      {brand ? <Logo size={22} /> : <Text variant="heading">{title}</Text>}
      <View style={styles.right}>
        {right}
        <CoinPill amount={coins} />
        <Pressable
          onPress={onProfile}
          accessibilityRole="button"
          accessibilityLabel="Abrir perfil"
          hitSlop={layout.hitSlop}
        >
          <Avatar name={displayName} size={30} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: layout.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
