import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEventListener } from 'expo';
import { VideoView, useVideoPlayer, type SubtitleTrack } from 'expo-video';
import { WebView } from 'react-native-webview';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Gauge,
  Heart,
  Lightbulb,
  Maximize2,
  Network,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  Sparkles,
} from 'lucide-react-native';
import { colors, fonts, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Loader } from '@/components/ui/Loader';
import { VideoRow } from '@/components/content/VideoCards';
import { VIDEOS, categoryLabel } from '@/data/demo/catalog';
import { useVideo } from '@/features/content/useVideo';
import { useContentStore } from '@/state/content';
import { useLibraryStore } from '@/state/library';
import { formatDuration, formatViews, relativeDate } from '@/lib/format';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function SeekBar({
  position,
  duration,
  onSeek,
}: {
  position: number;
  duration: number;
  onSeek: (seconds: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const progress = duration > 0 ? Math.min(1, position / duration) : 0;
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel="Barra de progresso do vídeo"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={(event) => {
        if (width <= 0 || duration <= 0) return;
        const ratio = Math.max(0, Math.min(1, event.nativeEvent.locationX / width));
        onSeek(ratio * duration);
      }}
      style={styles.seekTouch}
    >
      <View style={styles.seekTrack}>
        <View style={[styles.seekFill, { width: `${progress * 100}%` }]} />
        <View style={[styles.seekKnob, { left: `${progress * 100}%` }]} />
      </View>
    </Pressable>
  );
}

interface DemoPlayerProps {
  startAt: number;
  onPersist: (position: number, duration: number, foregroundDelta: number) => void;
}

function DemoVideoPlayer({ startAt, onPersist }: DemoPlayerProps) {
  const player = useVideoPlayer(require('../../../assets/video/mind-demo.mp4'), (instance) => {
    instance.loop = false;
    instance.timeUpdateEventInterval = 1;
  });
  const videoRef = useRef<VideoView | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [ready, setReady] = useState(false);
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>([]);
  const [subtitleIndex, setSubtitleIndex] = useState(-1);

  const restored = useRef(false);
  const lastPersisted = useRef(0);
  const persistRef = useRef(onPersist);
  persistRef.current = onPersist;

  useEventListener(player, 'playingChange', ({ isPlaying }) => setPlaying(isPlaying));

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status !== 'readyToPlay') return;
    setDuration(player.duration);
    setReady(true);
    setSubtitleTracks([...player.availableSubtitleTracks]);
    if (!restored.current) {
      restored.current = true;
      if (startAt > 1) player.currentTime = Math.min(startAt, Math.max(0, player.duration - 1));
      lastPersisted.current = player.currentTime;
    }
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    setTime(currentTime);
    if (!player.playing) return;
    if (currentTime - lastPersisted.current >= 5) {
      const delta = Math.max(0, currentTime - lastPersisted.current);
      lastPersisted.current = currentTime;
      persistRef.current(currentTime, player.duration, delta);
    }
  });

  useEventListener(player, 'playToEnd', () => {
    persistRef.current(player.duration, player.duration, 0);
  });

  useEffect(() => {
    return () => {
      persistRef.current(
        player.currentTime,
        player.duration,
        Math.max(0, player.currentTime - lastPersisted.current),
      );
    };
  }, [player]);

  const seek = (seconds: number) => {
    player.currentTime = Math.max(0, Math.min(seconds, duration));
  };

  return (
    <View>
      <View style={styles.videoStage}>
        <VideoView
          ref={videoRef}
          player={player}
          style={styles.video}
          nativeControls={false}
          contentFit="contain"
          fullscreenOptions={{ enable: true }}
          onFirstFrameRender={() => setReady(true)}
        />
        {!ready ? (
          <View style={styles.stageOverlay} pointerEvents="none">
            <Text variant="caption" color={colors.textMuted}>Carregando clipe de demonstração…</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.controls}>
        <SeekBar position={time} duration={duration} onSeek={seek} />
        <View style={styles.controlRow}>
          <IconButton
            accessibilityLabel="Voltar 10 segundos"
            icon={<RotateCcw size={17} color={colors.textSecondary} strokeWidth={1.5} />}
            onPress={() => seek(time - 10)}
          />
          <Pressable
            onPress={() => (playing ? player.pause() : player.play())}
            accessibilityRole="button"
            accessibilityLabel={playing ? 'Pausar' : 'Reproduzir'}
            style={styles.playButton}
          >
            {playing ? (
              <Pause size={17} color={colors.black} fill={colors.black} />
            ) : (
              <Play size={17} color={colors.black} fill={colors.black} style={{ marginLeft: 2 }} />
            )}
          </Pressable>
          <IconButton
            accessibilityLabel="Avançar 10 segundos"
            icon={<RotateCw size={17} color={colors.textSecondary} strokeWidth={1.5} />}
            onPress={() => seek(time + 10)}
          />
          <Text variant="caption" color={colors.textMuted} style={{ flex: 1, marginLeft: 6, fontVariant: ['tabular-nums'] }}>
            {formatDuration(time)} / {formatDuration(duration)}
          </Text>
          <Pressable
            onPress={() => {
              const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
              setSpeed(next);
              player.playbackRate = next;
            }}
            accessibilityRole="button"
            accessibilityLabel="Velocidade de reprodução"
            style={styles.speed}
          >
            <Gauge size={14} color={colors.textSecondary} strokeWidth={1.5} />
            <Text variant="caption" color={colors.textSecondary}>{speed}×</Text>
          </Pressable>
          <IconButton
            accessibilityLabel="Tela cheia"
            icon={<Maximize2 size={16} color={colors.textSecondary} strokeWidth={1.5} />}
            onPress={() => void videoRef.current?.enterFullscreen()}
          />
        </View>
        <View style={styles.optionRow}>
          <Text variant="caption" color={colors.textMuted}>
            Qualidade: automática
          </Text>
          <Pressable
            onPress={() => {
              if (subtitleTracks.length === 0) return;
              const next = subtitleIndex + 1 >= subtitleTracks.length ? -1 : subtitleIndex + 1;
              setSubtitleIndex(next);
              player.subtitleTrack = next < 0 ? null : (subtitleTracks[next] ?? null);
            }}
            disabled={subtitleTracks.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Legendas"
          >
            <Text variant="caption" color={subtitleTracks.length > 0 ? colors.textSecondary : colors.textMuted}>
              Legendas: {subtitleTracks.length === 0 ? 'indisponíveis' : subtitleIndex < 0 ? 'desligadas' : (subtitleTracks[subtitleIndex]?.language ?? 'ligadas')}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function YouTubeEmbed({ youtubeId }: { youtubeId: string }) {
  const [failed, setFailed] = useState(false);
  const uri = `https://www.youtube.com/embed/${encodeURIComponent(
    youtubeId,
  )}?playsinline=1&rel=0&enablejsapi=0&origin=${encodeURIComponent('https://app.mind.quiet')}`;
  if (failed) {
    return (
      <View style={[styles.videoStage, styles.fallback]}>
        <Text variant="small" color={colors.textMuted} align="center">
          O player oficial não carregou, ou o dono do vídeo não permite incorporação.
        </Text>
        <Pressable
          onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`)}
          accessibilityRole="link"
          accessibilityLabel="Abrir no YouTube"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}
        >
          <Text variant="caption" color={colors.text}>Abrir no YouTube</Text>
          <ExternalLink size={12} color={colors.text} strokeWidth={1.5} />
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.videoStage}>
      <WebView
        source={{ uri, headers: { Referer: 'https://app.mind.quiet/' } }}
        style={styles.video}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        onShouldStartLoadWithRequest={(request) => {
          const url = request.url;
          if (url.includes('youtube.com/watch') || url.includes('youtu.be/') || url.includes('youtube.com/redirect')) {
            void Linking.openURL(url).catch(() => undefined);
            return false;
          }
          return true;
        }}
      />
    </View>
  );
}

function MindAiTile({
  icon,
  label,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.aiTile, { opacity: pressed ? 0.7 : 1 }]}
    >
      {icon}
      <Text variant="caption" style={{ fontFamily: fonts.medium }}>{label}</Text>
    </Pressable>
  );
}

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { video, loading: videoLoading, error: videoError } = useVideo(id);
  const contentVideos = useContentStore((state) => state.videos);

  const progressEntry = useLibraryStore((state) => (id ? state.progress[id] : undefined));
  const recordProgress = useLibraryStore((state) => state.recordProgress);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const likedVideoIds = useLibraryStore((state) => state.likedVideoIds);
  const toggleLike = useLibraryStore((state) => state.toggleLike);

  const [descriptionOpen, setDescriptionOpen] = useState(false);

  const startAt = progressEntry?.positionSeconds ?? 0;
  const saved = savedVideos.some((entry) => entry.videoId === id);
  const liked = id ? likedVideoIds.includes(id) : false;

  const related = useMemo(() => {
    if (!video) return [];
    const pool = [...Object.values(contentVideos), ...VIDEOS];
    const seen = new Set<string>();
    return pool
      .filter((item) => {
        if (item.id === video.id || item.channelId !== video.channelId || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .slice(0, 2);
  }, [video, contentVideos]);

  const handlePersist = useCallback(
    (position: number, duration: number, foregroundDelta: number) => {
      if (!video || !id || duration <= 0) return;
      recordProgress({
        videoId: id,
        positionSeconds: position,
        durationSeconds: duration,
        foregroundDelta,
      });
    },
    [id, recordProgress, video],
  );

  const share = async () => {
    if (!video) return;
    await Share.share({
      message: `${video.title} — ${video.channelName} · no MIND${video.youtubeId ? `\nhttps://www.youtube.com/watch?v=${video.youtubeId}` : ''}`,
    });
  };

  if (!video) {
    return (
      <Screen>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <IconButton
            accessibilityLabel="Voltar"
            icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
            onPress={() => router.back()}
          />
        </View>
        {videoLoading ? (
          <Loader label="Carregando vídeo…" />
        ) : (
          <EmptyState
            title={videoError ? 'Vídeo indisponível' : 'Vídeo não encontrado'}
            description={videoError ?? 'Este conteúdo não está no catálogo atual.'}
            action={<Text variant="small" color={colors.textMuted}>Volte e escolha outro.</Text>}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }} edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="caption" color={colors.textMuted}>Player</Text>
        <View style={{ width: 40 }} />
      </View>

      {video.youtubeId ? (
        <YouTubeEmbed youtubeId={video.youtubeId} />
      ) : video.isDemo ? (
        <DemoVideoPlayer startAt={startAt} onPersist={handlePersist} />
      ) : (
        <View style={{ paddingHorizontal: 20, marginTop: 8 }}>
          <Notice
            title="Sem fonte de reprodução"
            body="Este conteúdo não tem um player oficial associado. Você ainda pode usar o Mind AI se houver transcrição."
          />
        </View>
      )}

      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        <Text variant="heading">{video.title}</Text>
        <Text variant="caption" color={colors.textMuted} style={{ marginTop: 6 }}>
          {video.viewCount ? `${formatViews(video.viewCount)} · ` : ''}
          {relativeDate(video.publishedAt)} · {categoryLabel(video.categoryIds[0] ?? '')}
        </Text>

        <View style={styles.channelRow}>
          <Avatar name={video.channelName} size={34} />
          <Pressable
            onPress={() => router.push({ pathname: '/channel/[id]', params: { id: video.channelId } })}
            style={{ flex: 1 }}
            accessibilityRole="button"
          >
            <Text variant="small" style={{ fontFamily: fonts.medium }}>{video.channelName}</Text>
            <Text variant="caption" color={colors.textMuted}>Ver canal</Text>
          </Pressable>
          <Pressable
            onPress={() => id && toggleLike(id)}
            accessibilityRole="button"
            accessibilityLabel={liked ? 'Remover curtida' : 'Curtir'}
            style={styles.action}
          >
            <Heart size={17} color={liked ? colors.text : colors.textMuted} fill={liked ? colors.text : 'none'} strokeWidth={1.5} />
            <Text variant="caption" color={liked ? colors.text : colors.textMuted}>Curtir</Text>
          </Pressable>
          <Pressable
            onPress={() => id && toggleSaved(id)}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remover da biblioteca' : 'Salvar'}
            style={styles.action}
          >
            {saved ? (
              <BookmarkCheck size={17} color={colors.text} strokeWidth={1.5} />
            ) : (
              <Bookmark size={17} color={colors.textMuted} strokeWidth={1.5} />
            )}
            <Text variant="caption" color={saved ? colors.text : colors.textMuted}>Salvar</Text>
          </Pressable>
          <Pressable onPress={() => void share()} accessibilityRole="button" accessibilityLabel="Compartilhar" style={styles.action}>
            <Share2 size={17} color={colors.textMuted} strokeWidth={1.5} />
            <Text variant="caption" color={colors.textMuted}>Compartilhar</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => setDescriptionOpen((value) => !value)} style={{ marginTop: 18 }} accessibilityRole="button">
          <Text variant="caption" color={colors.textMuted}>
            {descriptionOpen ? video.description : `${video.description.slice(0, 116)}${video.description.length > 116 ? '…' : ''}`}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
            <Text variant="caption" color={colors.text}>{descriptionOpen ? 'Menos' : 'Mais'}</Text>
            {descriptionOpen ? (
              <ChevronUp size={12} color={colors.text} />
            ) : (
              <ChevronDown size={12} color={colors.text} />
            )}
          </View>
        </Pressable>

        <Card style={{ marginTop: 22, padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color={colors.textSecondary} strokeWidth={1.5} />
            <Text variant="bodyStrong">Mind AI</Text>
          </View>
          <Text variant="caption" color={colors.textMuted} style={{ marginTop: 4 }}>
            Transforme este vídeo em conhecimento.
          </Text>
          <View style={styles.aiGrid}>
            <MindAiTile
              icon={<FileText size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Resumo"
              onPress={() => router.push({ pathname: '/ai/[videoId]', params: { videoId: video.id, tab: 'summary' } })}
            />
            <MindAiTile
              icon={<Network size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Mapa mental"
              onPress={() => router.push({ pathname: '/ai/[videoId]', params: { videoId: video.id, tab: 'mindmap' } })}
            />
            <MindAiTile
              icon={<Lightbulb size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Explicar melhor"
              onPress={() => router.push({ pathname: '/ai/[videoId]', params: { videoId: video.id, tab: 'explain' } })}
            />
            <MindAiTile
              icon={<CheckCircle2 size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Aplicar hoje"
              onPress={() => router.push({ pathname: '/ai/[videoId]', params: { videoId: video.id, tab: 'apply' } })}
            />
          </View>
        </Card>

        {video.isDemo ? (
          <Notice
            title="Conteúdo de demonstração"
            body="Este vídeo é um exemplo do catálogo local. O clipe toca um arquivo incluído no app; não há download ou raspagem de vídeos."
            icon={<ExternalLink size={14} color={colors.textMuted} strokeWidth={1.5} />}
          />
        ) : null}

        {related.length > 0 ? (
          <View style={{ marginTop: 26 }}>
            <Text variant="micro" color={colors.textMuted}>MAIS DESTE CANAL</Text>
            <View style={{ marginTop: 6 }}>
              {related.map((item) => (
                <VideoRow
                  key={item.id}
                  video={item}
                  onPress={() => router.push({ pathname: '/player/[id]', params: { id: item.id } })}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ height: 28 }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  videoStage: {
    aspectRatio: 16 / 9,
    width: '100%',
    backgroundColor: colors.surface,
    marginTop: 6,
    overflow: 'hidden',
  },
  video: { flex: 1 },
  stageOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  controls: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 },
  seekTouch: { height: 26, justifyContent: 'center' },
  seekTrack: { height: 3, backgroundColor: colors.line, borderRadius: 2 },
  seekFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.text, borderRadius: 2 },
  seekKnob: { position: 'absolute', top: -3, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.text, marginLeft: -4 },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 2,
    paddingBottom: 4,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginRight: 4,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingVertical: 12,
  },
  action: { alignItems: 'center', gap: 3, width: 60 },
  aiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  aiTile: {
    width: '48%',
    minHeight: 62,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.black,
    padding: 12,
    gap: 8,
    justifyContent: 'center',
  },
});
