import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { colors, fonts, radius } from '@/design/tokens';
import { Text } from './Text';

export interface ChipOption {
  id: string;
  label: string;
}

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.text : colors.transparent,
          borderColor: selected ? colors.text : colors.lineStrong,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: fonts.medium,
          fontSize: 12,
          lineHeight: 16,
          color: selected ? colors.black : colors.textSecondary,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface ChipRowProps {
  options: ChipOption[];
  selectedId?: string;
  onSelect: (id: string) => void;
  contentPadding?: number;
  showAll?: boolean;
}

export function ChipRow({ options, selectedId, onSelect, contentPadding = 20, showAll }: ChipRowProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: contentPadding, gap: 8 }}
    >
      {showAll ? (
        <Chip label="Tudo" selected={selectedId === 'all'} onPress={() => onSelect('all')} />
      ) : null}
      {options.map((option) => (
        <Chip
          key={option.id}
          label={option.label}
          selected={selectedId === option.id}
          onPress={() => onSelect(option.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
