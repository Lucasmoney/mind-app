import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fonts, radius } from '@/design/tokens';
import { Text } from './Text';

export function CoinGlyph({ size = 13, color = colors.gold }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Circle cx={8} cy={8} r={6.4} stroke={color} strokeWidth={1.3} />
      <Circle cx={8} cy={8} r={2.2} fill={color} />
    </Svg>
  );
}

interface CoinPillProps {
  amount: number;
  size?: 'sm' | 'md';
}

/** Discreet balance. Gold appears here and nowhere else in the chrome. */
export function CoinPill({ amount, size = 'md' }: CoinPillProps) {
  return (
    <View style={[styles.pill, size === 'sm' && styles.pillSm]} accessibilityLabel={`${amount} moedas`}>
      <CoinGlyph size={size === 'sm' ? 11 : 13} />
      <Text
        style={{
          fontFamily: fonts.medium,
          fontSize: size === 'sm' ? 11 : 12,
          color: colors.textSecondary,
          fontVariant: ['tabular-nums'],
          lineHeight: size === 'sm' ? 14 : 16,
        }}
      >
        {amount}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  pillSm: {
    height: 22,
    paddingHorizontal: 8,
  },
});
