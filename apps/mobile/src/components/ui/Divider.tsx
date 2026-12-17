import { View } from 'react-native';
import { colors } from '@/design/tokens';

export function Divider({ inset = 0, color = colors.line }: { inset?: number; color?: string }) {
  return <View style={{ height: 1, backgroundColor: color, marginLeft: inset, marginRight: inset }} />;
}
