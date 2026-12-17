import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { colors, fonts } from '@/design/tokens';
import { Text } from './Text';

interface AvatarProps {
  name: string;
  size?: number;
  bordered?: boolean;
  /** Official channel image. Falls back to initials if absent or broken. */
  uri?: string;
}

/** Monogram avatar, or the official channel image when available. */
export function Avatar({ name, size = 34, bordered = true, uri }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailed(true)}
        accessibilityLabel={name}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.elevated,
          borderWidth: bordered ? 1 : 0,
          borderColor: colors.lineStrong,
        }}
      />
    );
  }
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
