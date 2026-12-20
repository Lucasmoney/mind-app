import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEventListener } from 'expo';
import { VideoView, useVideoPlayer, type SubtitleTrack } from 'expo-video';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  AlignLeft,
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
  ListChecks,
  Maximize2,
  Network,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Share2,
  Sparkles,
  Swords,
} from 'lucide-react-native';
import { colors, fonts, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Loader } from '@/components/ui/Loader';
import { VideoRow } from '@/components/content/VideoCards';
import { VIDEOS, categoryLabel } from '@/data/demo/catalog';
import { useVideo } from '@/features/content/useVideo';
import { useTranscript } from '@/features/ai/useTranscript';
import { formatChapterTimestamp, parseDescriptionChapters } from '@/features/ai/metadataFallback';
import { getIsApiConfigured } from '@/services/apiClient';
import { useContentStore } from '@/state/content';
import { useLibraryStore } from '@/state/library';
import { useVideosStore } from '@/state/videos';
import { formatDuration, formatViews, relativeDate } from '@/lib/format';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function youtubeErrorMessage(code: number | null, embeddable?: boolean): string {
  if (embeddable === false) {
    return 'O proprietário deste vídeo não permite reprodução incorporada fora do YouTube.';
  }
  switch (code) {
    case 2:
      return 'Identificador ou parâmetro de vídeo inválido no player oficial do YouTube (código 2).';
    case 5:
      return 'Não foi possível reproduzir o vídeo no player HTML5 incorporado (código 5).';
    case 100:
      return 'Vídeo não encontrado, privado ou removido no YouTube (código 100).';
    case 101:
    case 150:
      return 'O dono do vídeo desativou a reprodução incorporada em outros apps (código ' + code + ').';
    default:
      return 'O player oficial do YouTube não pôde ser carregado ou a incorporação foi bloqueada.';
  }
}

function buildYoutubeIframeHtml(youtubeId: string, startAt: number): string {
  const safeStart = Math.max(0, Math.floor(startAt));
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <style>
      html, body, #player {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background-color: #000000;
        overflow: hidden;
      }
      iframe {
        width: 100%;
        height: 100%;
        border: 0;
      }
    </style>
  </head>
  <body>
    <div id="player"></div>
    <script>
      (function () {
        var VIDEO_ID = ${JSON.stringify(youtubeId)};
        var START_AT = ${safeStart};
        var ORIGIN = 'https://app.mind.quiet';
        var player = null;
        var readyFired = false;
        var progressTimer = null;

        function post(payload) {
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify(payload));
            }
          } catch (e) {}
        }

        function stopTimer() {
          if (progressTimer) {
            clearInterval(progressTimer);
            progressTimer = null;
          }
        }

        function startTimer() {
          stopTimer();
          progressTimer = setInterval(function () {
            if (!player || !player.getCurrentTime || !player.getDuration) return;
            post({
              type: 'timeUpdate',
              currentTime: Number(player.getCurrentTime() || 0),
              duration: Number(player.getDuration() || 0)
            });
          }, 5000);
        }

        var loadTimeout = setTimeout(function () {
          if (!readyFired) {
            post({ type: 'onError', code: 0 });
          }
        }, 12000);

        window.onYouTubeIframeAPIReady = function () {
          try {
            player = new YT.Player('player', {
              width: '100%',
              height: '100%',
              videoId: VIDEO_ID,
              playerVars: {
                enablejsapi: 1,
                playsinline: 1,
                rel: 0,
                cc_load_policy: 1,
                controls: 1,
                modestbranding: 1,
                origin: ORIGIN,
                start: START_AT > 1 ? START_AT : 0
              },
              events: {
                onReady: function (event) {
                  readyFired = true;
                  clearTimeout(loadTimeout);
                  var dur = event && event.target && event.target.getDuration
                    ? Number(event.target.getDuration() || 0)
                    : 0;
                  post({ type: 'onReady', duration: dur });
                },
                onStateChange: function (event) {
                  var state = event ? event.data : -1;
                  var currentTime = event && event.target && event.target.getCurrentTime
                    ? Number(event.target.getCurrentTime() || 0)
                    : 0;
                  var duration = event && event.target && event.target.getDuration
                    ? Number(event.target.getDuration() || 0)
                    : 0;
                  if (state === 1) startTimer();
                  else stopTimer();
                  post({
                    type: 'onStateChange',
                    state: state,
                    currentTime: currentTime,
                    duration: duration
                  });
                },
                onError: function (event) {
                  clearTimeout(loadTimeout);
                  stopTimer();
                  post({ type: 'onError', code: event ? Number(event.data) : 0 });
                }
              }
            });
          } catch (err) {
            clearTimeout(loadTimeout);
            post({ type: 'onError', code: 0 });
          }
        };

        var tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.onerror = function () {
          clearTimeout(loadTimeout);
          post({ type: 'onError', code: 0 });
        };
        document.head.appendChild(tag);
      })();
    </script>
  </body>
</html>`;
}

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

interface YouTubeEmbedProps {
  youtubeId: string;
  embeddable?: boolean;
  startAt: number;
  fallbackDuration: number;
  onProgress: (position: number, duration: number, foregroundDelta: number) => void;
}

/**
 * Official YouTube IFrame Player API embed.
 * - Uses official controls only (zero MIND overlay controls on top of the player).
 * - Listens to `onReady`, `onStateChange`, and `onError` (2, 5, 100, 101, 150).
 * - Saves playback progress locally without awarding XP/coins.
 */
function YouTubeEmbed({ youtubeId, embeddable, startAt, fallbackDuration, onProgress }: YouTubeEmbedProps) {
  const [errorCode, setErrorCode] = useState<number | null>(embeddable === false ? 150 : null);
  const lastSavedPosition = useRef(startAt);
  const initialStartRef = useRef(startAt);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    setErrorCode(embeddable === false ? 150 : null);
    lastSavedPosition.current = startAt;
    initialStartRef.current = startAt;
  }, [youtubeId, embeddable]);

  const html = useMemo(() => buildYoutubeIframeHtml(youtubeId, initialStartRef.current), [youtubeId]);
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          code?: number;
          state?: number;
          currentTime?: number;
          duration?: number;
        };

        if (msg.type === 'onError') {
          setErrorCode(typeof msg.code === 'number' ? msg.code : 0);
          return;
        }

        if (msg.type === 'onStateChange' || msg.type === 'timeUpdate') {
          const pos = Number(msg.currentTime ?? 0);
          const dur = Number(msg.duration ?? 0) || fallbackDuration;
          if (dur > 0 && pos >= 0) {
            const delta = Math.max(0, pos - lastSavedPosition.current);
            lastSavedPosition.current = pos;
            onProgressRef.current(pos, dur, delta);
          }
        }
      } catch {
        // Ignore malformed bridge messages.
      }
    },
    [fallbackDuration],
  );

  if (embeddable === false || errorCode !== null) {
    return (
      <View style={[styles.videoStage, styles.fallback]}>
        <Text variant="small" color={colors.textSecondary} align="center" style={{ paddingHorizontal: 24 }}>
          {youtubeErrorMessage(errorCode, embeddable)}
        </Text>
        <Button
          label="Abrir no YouTube"
          size="sm"
          variant="secondary"
          icon={<ExternalLink size={13} color={colors.text} strokeWidth={1.5} />}
          onPress={() => void Linking.openURL(watchUrl)}
          style={{ marginTop: 14 }}
        />
      </View>
    );
  }

  return (
    <View style={styles.videoStage}>
      <WebView
        source={{ html, baseUrl: 'https://app.mind.quiet' }}
        originWhitelist={['*']}
        style={styles.video}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        onMessage={handleMessage}
        onError={() => setErrorCode(0)}
        onHttpError={() => setErrorCode(0)}
        onShouldStartLoadWithRequest={(request) => {
          const url = request.url;
          if (
            url.includes('youtube.com/watch') ||
            url.includes('youtu.be/') ||
            url.includes('youtube.com/redirect')
          ) {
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
  subtitle,
  fullWidth,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  fullWidth?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.aiTile,
        fullWidth ? styles.aiTileFull : null,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {icon}
      <View style={fullWidth ? { flex: 1 } : undefined}>
        <Text variant="caption" style={{ fontFamily: fonts.medium }}>{label}</Text>
        {subtitle ? (
          <Text variant="caption" color={colors.textMuted} style={{ fontSize: 11, marginTop: 1 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function PlayerScreen() {
  const { id, startAt: startAtParam } = useLocalSearchParams<{ id: string; startAt?: string }>();
  const router = useRouter();
  const { video, loading: videoLoading, error: videoError } = useVideo(id);
  const {
    hasTranscript,
    transcript,
    transcribing,
    transcribeError,
    transcribedWithGemini,
    transcribeWithGemini,
  } = useTranscript(video?.id ?? id ?? '', {
    autoTranscribe: true,
    video: video
      ? {
          title: video.title,
          channelName: video.channelName,
          description: video.description,
          durationSeconds: video.durationSeconds,
          youtubeId: video.youtubeId,
        }
      : undefined,
  });
  const recentVideos = useVideosStore((state) => state.videos);
  const contentVideos = useContentStore((state) => state.videos);

  const progressEntry = useLibraryStore((state) => (id ? state.progress[id] : undefined));
  const recordProgress = useLibraryStore((state) => state.recordProgress);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const likedVideoIds = useLibraryStore((state) => state.likedVideoIds);
  const toggleLike = useLibraryStore((state) => state.toggleLike);
  const addNote = useLibraryStore((state) => state.addNote);

  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [transcriptExpanded, setTranscriptExpanded] = useState(true);
  const chapters = useMemo(() => (video ? parseDescriptionChapters(video.description) : []), [video]);

  const parsedStartAt = startAtParam ? Number(startAtParam) : NaN;
  const startAt =
    Number.isFinite(parsedStartAt) && parsedStartAt >= 0
      ? parsedStartAt
      : (progressEntry?.positionSeconds ?? 0);
  const saved = savedVideos.some((entry) => entry.videoId === id);
  const liked = id ? likedVideoIds.includes(id) : false;

  const related = useMemo(() => {
    if (!video) return [];
    const pool = [...Object.values(recentVideos), ...Object.values(contentVideos), ...VIDEOS];
    const seen = new Set<string>();
    return pool
      .filter((item) => {
        if (item.id === video.id || item.channelId !== video.channelId || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .slice(0, 2);
  }, [video, recentVideos, contentVideos]);

  // Saves watch progress/history only. Never grants XP/coins for watching YouTube videos.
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

  const createLinkedNote = () => {
    if (!video) return;
    const note = addNote({
      videoId: video.id,
      title: video.title,
      body: '',
      tags: video.categoryIds.slice(0, 2),
    });
    router.push({ pathname: '/note/[id]', params: { id: note.id } });
  };

  const openMindAi = (tab: string) => {
    if (!video) return;
    router.push({
      pathname: '/ai/[videoId]',
      params: {
        videoId: video.id,
        tab,
        autoRun: '1',
        title: video.title,
        channelName: video.channelName,
        description: video.description,
        durationSeconds: String(video.durationSeconds || 0),
        ...(video.youtubeId ? { youtubeId: video.youtubeId } : {}),
      },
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
        <YouTubeEmbed
          youtubeId={video.youtubeId}
          embeddable={video.embeddable}
          startAt={startAt}
          fallbackDuration={video.durationSeconds}
          onProgress={handlePersist}
        />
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
          {relativeDate(video.publishedAt)}
          {video.categoryIds[0] ? ` · ${categoryLabel(video.categoryIds[0])}` : ''}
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
              onPress={() => openMindAi('summary')}
            />
            <MindAiTile
              icon={<Network size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Mapa mental"
              onPress={() => openMindAi('mindmap')}
            />
            <MindAiTile
              icon={<Lightbulb size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Explicar melhor"
              onPress={() => openMindAi('explain')}
            />
            <MindAiTile
              icon={<CheckCircle2 size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Aplicar hoje"
              onPress={() => openMindAi('apply')}
            />
            <MindAiTile
              fullWidth
              icon={<ListChecks size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              label="Quiz"
              subtitle="Testar compreensão e fixar ideias principais"
              onPress={() => openMindAi('quiz')}
            />
            <MindAiTile
              fullWidth
              icon={<AlignLeft size={16} color={hasTranscript ? colors.positive : colors.textSecondary} strokeWidth={1.5} />}
              label="Transcrição"
              subtitle={
                transcribing
                  ? 'Transcrevendo vídeo com Gemini…'
                  : hasTranscript && transcript
                    ? `${transcript.segments.length} trechos prontos · buscar, copiar ou editar`
                    : getIsApiConfigured()
                      ? 'Transcrever automaticamente com Gemini, colar ou importar SRT/VTT'
                      : 'Conectar servidor MIND ou colar/importar SRT/VTT'
              }
              onPress={() => openMindAi('transcript')}
            />
          </View>

          <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 10 }}>
            <Pressable
              onPress={() => setTranscriptExpanded((v) => !v)}
              accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, flexWrap: 'wrap' }}>
                <Text variant="micro" color={colors.textMuted}>
                  {hasTranscript && transcript
                    ? `TRANSCRIÇÃO DO VÍDEO (${transcript.segments.length} TRECHOS)`
                    : chapters.length > 0
                      ? `CAPÍTULOS DO VÍDEO (${chapters.length})`
                      : 'TRANSCRIÇÃO DO VÍDEO'}
                </Text>
                {hasTranscript && transcribedWithGemini ? (
                  <View style={styles.geminiBadge}>
                    <Sparkles size={10} color={colors.positive} strokeWidth={1.7} />
                    <Text variant="caption" color={colors.textSecondary} style={{ fontSize: 10, lineHeight: 14 }}>
                      Transcrito com Gemini
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="caption" color={colors.textSecondary}>
                {transcriptExpanded ? 'Ocultar' : 'Mostrar'}
              </Text>
            </Pressable>

            {transcribing ? (
              <View style={styles.transcribingRow}>
                <ActivityIndicator size="small" color={colors.textSecondary} />
                <Text variant="caption" color={colors.textSecondary}>
                  Transcrevendo vídeo com Gemini...
                </Text>
              </View>
            ) : null}

            {transcriptExpanded && !transcribing ? (
              hasTranscript && transcript ? (
                <View style={{ gap: 8 }}>
                  <ScrollView
                    nestedScrollEnabled
                    showsVerticalScrollIndicator
                    style={styles.transcriptScroll}
                    contentContainerStyle={{ gap: 8, paddingRight: 4 }}
                  >
                    {transcript.segments.map((seg, idx) => (
                      <View key={`${seg.startSeconds}-${idx}`} style={{ flexDirection: 'row', gap: 8 }}>
                        <Text variant="caption" color={colors.textMuted} style={styles.transcriptTimestamp}>
                          [{formatChapterTimestamp(seg.startSeconds)}]
                        </Text>
                        <Text variant="caption" color={colors.textSecondary} style={{ flex: 1, lineHeight: 18 }}>
                          {seg.text}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                  <Pressable onPress={() => openMindAi('transcript')} style={{ marginTop: 2 }} accessibilityRole="button">
                    <Text variant="caption" color={colors.text}>
                      Abrir transcrição completa e busca ({transcript.segments.length} trechos) →
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {transcribeError ? (
                    <Text variant="caption" color={colors.danger}>
                      {transcribeError}
                    </Text>
                  ) : null}

                  {getIsApiConfigured() ? (
                    <Button
                      label="Transcrever com Gemini"
                      size="sm"
                      variant="primary"
                      icon={<Sparkles size={13} color={colors.black} strokeWidth={1.7} />}
                      onPress={() => void transcribeWithGemini()}
                    />
                  ) : (
                    <Button
                      label="Conectar servidor MIND"
                      size="sm"
                      variant="secondary"
                      icon={<Settings size={13} color={colors.text} strokeWidth={1.5} />}
                      onPress={() => router.push('/settings')}
                    />
                  )}

                  {chapters.length > 0 ? (
                    <View style={{ gap: 6, marginTop: 2 }}>
                      {chapters.slice(0, 4).map((ch) => (
                        <View key={`${ch.seconds}-${ch.title}`} style={{ flexDirection: 'row', gap: 8 }}>
                          <Text variant="caption" color={colors.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
                            [{formatChapterTimestamp(ch.seconds)}]
                          </Text>
                          <Text variant="caption" color={colors.textSecondary} style={{ flex: 1 }} numberOfLines={1}>
                            {ch.title}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : !transcribeError ? (
                    <Text variant="caption" color={colors.textMuted}>
                      {getIsApiConfigured()
                        ? 'Toque acima para transcrever com Gemini ou abra Transcrição para colar/importar SRT ou VTT.'
                        : 'Conecte o Servidor MIND em Configurações para transcrição automática com Gemini, ou cole um SRT/VTT em Transcrição.'}
                    </Text>
                  ) : null}

                  <Pressable onPress={() => openMindAi('transcript')} accessibilityRole="button">
                    <Text variant="caption" color={colors.textSecondary}>
                      Colar texto ou importar SRT/VTT →
                    </Text>
                  </Pressable>
                </View>
              )
            ) : null}
          </View>

          <View style={styles.shortcutRow}>
            <Pressable
              onPress={createLinkedNote}
              accessibilityRole="button"
              style={({ pressed }) => [styles.shortcutButton, { opacity: pressed ? 0.7 : 1 }]}
            >
              <NotebookPen size={14} color={colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color={colors.textSecondary}>Anotar ideia</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/missions')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.shortcutButton, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Swords size={14} color={colors.textSecondary} strokeWidth={1.5} />
              <Text variant="caption" color={colors.textSecondary}>Missões</Text>
            </Pressable>
          </View>
        </Card>

        {video.isDemo ? (
          <View style={{ marginTop: 14 }}>
            <Notice
              title="Conteúdo de demonstração"
              body="Este vídeo é um exemplo do catálogo local. O clipe toca um arquivo incluído no app; não há download ou raspagem de vídeos."
              icon={<ExternalLink size={14} color={colors.textMuted} strokeWidth={1.5} />}
            />
          </View>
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
    backgroundColor: colors.black,
    marginTop: 6,
    overflow: 'hidden',
  },
  video: { flex: 1, backgroundColor: colors.black },
  stageOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  fallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, paddingVertical: 20 },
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
  aiTileFull: {
    width: '100%',
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  geminiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  transcribingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.black,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  transcriptScroll: {
    maxHeight: 240,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.black,
    padding: 10,
  },
  transcriptTimestamp: {
    fontVariant: ['tabular-nums'],
    minWidth: 48,
  },
  shortcutRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  shortcutButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    paddingVertical: 9,
  },
});
