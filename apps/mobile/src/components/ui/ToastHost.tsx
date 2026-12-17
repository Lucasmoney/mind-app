import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@/design/tokens';
import { useUiStore } from '@/state/ui';
import { Text } from './Text';

export function ToastHost() {
  const toast = useUiStore((state) => state.toast);
  const clear = useUiStore((state) => state.clearToast);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clear, 2800);
    return () => clearTimeout(timer);
  }, [toast, clear]);

  if (!toast) return null;

  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 16) + 72 }]}>
      <View style={[styles.toast, toast.tone === 'error' ? { borderColor: colors.danger } : null]}>
        <Text variant="small" align="center">
          {toast.message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  toast: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxWidth: 420,
  },
});
