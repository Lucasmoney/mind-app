import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors } from '@/design/tokens';
import { Text } from './Text';

export function Loader({ label }: { label?: string }) {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={colors.textSecondary} />
      {label ? (
        <Text variant="caption" color={colors.textMuted}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, gap: 10 },
});
