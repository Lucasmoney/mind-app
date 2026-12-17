import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, Compass, Home, Library, Music2 } from 'lucide-react-native';
import { colors, fonts } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { MiniPlayer } from '@/components/music/MiniPlayer';

const ICONS = {
  index: Home,
  explore: Compass,
  library: Library,
  music: Music2,
  progress: Activity,
} as const;

type RouteName = keyof typeof ICONS;

/**
 * Structural subset of expo-router's BottomTabBarProps for SDK 58.
 * SDK 58 passes navigateToTab instead of a navigation prop.
 */
interface MindTabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } } | undefined>;
  navigateToTab: (routeKey: string) => void;
}

export function MindTabBar({ state, descriptors, navigateToTab }: MindTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <MiniPlayer />
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = descriptors[route.key]?.options.title ?? route.name;
          const Icon = ICONS[route.name as RouteName] ?? Home;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => navigateToTab(route.key)}
              style={styles.item}
            >
              <Icon
                size={19}
                color={focused ? colors.text : colors.textMuted}
                strokeWidth={focused ? 1.8 : 1.4}
              />
              <Text
                style={{
                  fontFamily: focused ? fonts.medium : fonts.regular,
                  fontSize: 9.5,
                  letterSpacing: 0.2,
                  color: focused ? colors.text : colors.textMuted,
                  lineHeight: 13,
                }}
              >
                {label}
              </Text>
              <View style={[styles.dot, { opacity: focused ? 1 : 0 }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.black,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  row: {
    flexDirection: 'row',
    height: 54,
    alignItems: 'center',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: '100%',
  },
  dot: {
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.text,
  },
});
