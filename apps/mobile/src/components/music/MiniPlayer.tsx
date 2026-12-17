import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Pause, Play, SkipForward } from 'lucide-react-native';
import { colors, fonts, radius } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { Artwork } from '@/components/content/Artwork';
import { useMusicPlayer } from './MusicProvider';

export function MiniPlayer() {
  const router = useRouter();
  const { track, playing, position, duration, toggle, next } = useMusicPlayer();
  if (!track) return null;
  const progress = duration > 0 ? Math.min(1, position / duration) : 0;

  return (
    <Pressable
      onPress={() => router.navigate('/music')}
      accessibilityRole="button"
      accessibilityLabel={`Música: ${track.title}, de ${track.artist}`}
      style={styles.wrap}
    >
      <Artwork seed={track.artworkSeed} height={30} quiet style={{ width: 30, borderRadius: radius.sm }} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="caption" numberOfLines={1} style={{ fontFamily: fonts.medium }}>{track.title}</Text>
        <Text variant="caption" color={colors.textMuted} numberOfLines={1}>{track.artist}</Text>
      </View>
      <Pressable
        onPress={toggle}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={playing ? 'Pausar música' : 'Tocar música'}
        style={{ padding: 6 }}
      >
        {playing ? (
          <Pause size={16} color={colors.text} fill={colors.text} strokeWidth={1.5} />
        ) : (
          <Play size={16} color={colors.text} fill={colors.text} strokeWidth={1.5} />
        )}
      </Pressable>
      <Pressable onPress={next} hitSlop={10} accessibilityRole="button" accessibilityLabel="Próxima faixa" style={{ padding: 6 }}>
        <SkipForward size={16} color={colors.textSecondary} strokeWidth={1.5} />
      </Pressable>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1.5,
    backgroundColor: colors.line,
  },
  fill: { height: 1.5, backgroundColor: colors.textSecondary },
});
