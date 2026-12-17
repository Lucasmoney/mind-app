import { View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from '@/design/tokens';
import { Text } from './Text';

interface MarkProps {
  size?: number;
  color?: string;
}

/**
 * The MIND mark: one geometric M that also reads as a mountain range.
 * Monochrome, no gradient, no glow.
 */
export function MindMark({ size = 24, color = colors.text }: MarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path
        d="M5 32V8l15 17L35 8v24"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </Svg>
  );
}

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  style?: ViewStyle;
}

export function Logo({ size = 22, showWordmark = true, style }: LogoProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>
      <MindMark size={size} />
      {showWordmark ? (
        <Text
          style={{ fontFamily: fonts.medium, fontSize: size * 0.62, letterSpacing: 5, lineHeight: size * 0.8 }}
        >
          MIND
        </Text>
      ) : null}
    </View>
  );
}
