import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Bookmark, BookmarkCheck, Play } from 'lucide-react-native';
import type { Video } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { Artwork } from './Artwork';
import { formatDuration, formatViews, relativeDate } from '@/lib/format';

function CardThumbnail({ video, height, quiet }: { video: Video; height: number; quiet?: boolean }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [video.thumbnailUrl]);

  if (video.thumbnailUrl && !failed) {
    return (
      <Image
        source={{ uri: video.thumbnailUrl }}
        style={{ width: '100%', height, backgroundColor: colors.surface }}
        resizeMode="cover"
        onError={() => setFailed(true)}
        accessibilityLabel={`Miniatura de ${video.title}`}
      />
    );
  }

  return <Artwork seed={`${video.id}:${video.categoryIds[0] ?? 'mind'}`} height={height} quiet={quiet} />;
}

interface VideoPosterProps {
  video: Video;
  progress?: number;
  saved?: boolean;
  onPress?: () => void;
  onToggleSave?: () => void;
  height?: number;
}

export function VideoPoster({ video, progress, saved, onPress, onToggleSave, height = 176 }: VideoPosterProps) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir ${video.title}`}
        onPress={onPress}
        style={({ pressed }) => [styles.poster, { opacity: pressed ? 0.85 : 1 }]}
      >
        <CardThumbnail video={video} height={height} />
        {video.durationSeconds > 0 ? (
          <View style={styles.duration}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 10, color: colors.text }}>
              {formatDuration(video.durationSeconds)}
            </Text>
          </View>
        ) : null}
        <View style={styles.play}>
          <Play size={16} color={colors.text} strokeWidth={1.5} fill={colors.text} />
        </View>
        {progress !== undefined && progress > 0 ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(1, progress) * 100}%` }]} />
          </View>
        ) : null}
      </Pressable>
      <View style={styles.metaRow}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text numberOfLines={2} style={{ fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 }}>
            {video.title}
          </Text>
          <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
            {video.channelName}
            {video.viewCount ? ` · ${formatViews(video.viewCount)}` : ''}
            {` · ${relativeDate(video.publishedAt)}`}
          </Text>
        </View>
        {onToggleSave ? (
          <Pressable
            onPress={onToggleSave}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remover da biblioteca' : 'Salvar na biblioteca'}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, padding: 4 })}
          >
            {saved ? (
              <BookmarkCheck size={18} color={colors.text} strokeWidth={1.5} />
            ) : (
              <Bookmark size={18} color={colors.textMuted} strokeWidth={1.5} />
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

interface VideoRowProps {
  video: Video;
  index?: number;
  progress?: number;
  saved?: boolean;
  onPress?: () => void;
  onToggleSave?: () => void;
}

export function VideoRow({ video, index, progress, saved, onPress, onToggleSave }: VideoRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${video.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.8 : 1 }]}
    >
      {index !== undefined ? (
        <Text variant="caption" color={colors.textMuted} style={{ width: 18 }}>
          {String(index).padStart(2, '0')}
        </Text>
      ) : null}
      <View style={styles.thumb}>
        <CardThumbnail video={video} height={64} quiet />
        {video.durationSeconds > 0 ? (
          <View style={styles.durationSmall}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 9, color: colors.text }}>
              {formatDuration(video.durationSeconds)}
            </Text>
          </View>
        ) : null}
        {progress !== undefined && progress > 0 ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(1, progress) * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text numberOfLines={2} style={{ fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 }}>
          {video.title}
        </Text>
        <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
          {video.channelName}
          {video.viewCount ? ` · ${formatViews(video.viewCount)}` : ''}
        </Text>
      </View>
      {onToggleSave ? (
        <Pressable
          onPress={onToggleSave}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remover da biblioteca' : 'Salvar na biblioteca'}
        >
          {saved ? (
            <BookmarkCheck size={17} color={colors.text} strokeWidth={1.5} />
          ) : (
            <Bookmark size={17} color={colors.textMuted} strokeWidth={1.5} />
          )}
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  poster: {
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    position: 'relative',
  },
  duration: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durationSmall: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  play: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  progressFill: { height: 2, backgroundColor: colors.text },
  metaRow: {
    flexDirection: 'row',
    gap: space.sm,
    paddingTop: 10,
    alignItems: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 9,
  },
  thumb: {
    width: 112,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
});
