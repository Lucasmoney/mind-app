import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts, radius } from '@/design/tokens';
import { Text } from './Text';

interface SegmentedProps {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}

export function Segmented({ options, value, onChange }: SegmentedProps) {
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.id)}
            style={({ pressed }) => [
              styles.item,
              active ? styles.active : null,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text
              style={{
                fontFamily: fonts.medium,
                fontSize: 12,
                color: active ? colors.black : colors.textMuted,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    padding: 3,
    gap: 2,
  },
  item: {
    flex: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  active: {
    backgroundColor: colors.text,
  },
});
