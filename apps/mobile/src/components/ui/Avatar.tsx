import { StyleSheet, View } from 'react-native';
import { colors, fonts } from '@/design/tokens';
import { Text } from './Text';

interface AvatarProps {
  name: string;
  size?: number;
  bordered?: boolean;
}

/** Monogram avatar. No faces are invented for real people. */
export function Avatar({ name, size = 34, bordered = true }: AvatarProps) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: bordered ? 1 : 0,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: fonts.medium,
          fontSize: size * 0.34,
          color: colors.textSecondary,
          lineHeight: size * 0.42,
        }}
      >
        {initials || '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.elevated,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
