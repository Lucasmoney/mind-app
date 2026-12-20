import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Search } from 'lucide-react-native';
import type { Channel } from '@mind/core';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import { Field } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Chip';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { Button } from '@/components/ui/Button';
import { VideoRow } from '@/components/content/VideoCards';
import { CHANNELS, VIDEOS } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useLibraryStore } from '@/state/library';
import { useVideosStore } from '@/state/videos';
import { getIsApiConfigured } from '@/services/apiClient';
import {
  isQuotaExceededError,
  youtubeService,
  type MindVideo,
  type VideoOrder,
  type YoutubeSetupRequired,
} from '@/services/youtubeService';
import { formatCompact } from '@/lib/format';
import { findPublicChannel, searchPublicYoutube } from '@/services/youtubePublic';

const ORDERS: { id: VideoOrder; label: string }[] = [
  { id: 'date', label: 'Recentes' },
  { id: 'relevance', label: 'Relevância' },
  { id: 'viewCount', label: 'Mais vistos' },
];

function dedupeVideos(items: MindVideo[]): MindVideo[] {
  const seen = new Set<string>();
  return items.filter((video) => {
    if (seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
}

export default function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const preferences = useProfileStore((state) => state.preferences);
  const toggleTrusted = useProfileStore((state) => state.toggleTrustedChannel);
  const toggleHidden = useProfileStore((state) => state.toggleHiddenChannel);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const progress = useLibraryStore((state) => state.progress);

  const storedChannel = useVideosStore((state) => (id ? state.channels[id] : undefined));
  const rememberChannel = useVideosStore((state) => state.rememberChannel);
  const rememberVideos = useVideosStore((state) => state.rememberVideos);

  const [channelData, setChannelData] = useState<Channel | undefined>(undefined);
  const [videos, setVideos] = useState<MindVideo[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [source, setSource] = useState<'youtube' | 'youtube_public' | 'catalog' | 'demo' | 'offline'>('offline');
  const [setupRequired, setSetupRequired] = useState<YoutubeSetupRequired | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string>();

  const [query, setQuery] = useState('');
  const [order, setOrder] = useState<VideoOrder>('date');
  const requestSeq = useRef(0);

  const channel =
    channelData ?? storedChannel ?? findPublicChannel(id) ?? CHANNELS.find((item) => item.id === id);

  const loadChannelVideos = useCallback(
    async (pageToken?: string, append = false) => {
      if (!id) return;

      const trimmedQ = query.trim();
      const seq = ++requestSeq.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);
      setQuotaExceeded(false);

      const loadPublicFallback = async (): Promise<boolean> => {
        if (append) return false;
        try {
          const publicItems = await searchPublicYoutube({
            channelId: id,
            ...(trimmedQ ? { q: trimmedQ } : {}),
            order,
            limit: 16,
          });
          if (seq !== requestSeq.current) return true;
          if (publicItems.length > 0) {
            const pubChannel =
              findPublicChannel(id) ?? {
                id,
                name: publicItems[0]!.channelName,
                handle: '',
                description: '',
                avatarSeed: publicItems[0]!.channelName,
              };
            rememberChannel(pubChannel);
            rememberVideos(publicItems);
            setChannelData(pubChannel);
            setVideos(publicItems);
            setNextPageToken(null);
            setSource('youtube_public');
            setSetupRequired(null);
            return true;
          }
        } catch {
          // Network/RSS failure falls through to demo fallback.
        }
        return false;
      };

      const applyDemoFallback = () => {
        const demoChannel = CHANNELS.find((item) => item.id === id) ?? findPublicChannel(id);
        const demoVideos = VIDEOS.filter((video) => {
          if (video.channelId !== id) return false;
          if (!trimmedQ) return true;
          return `${video.title} ${video.description}`.toLocaleLowerCase().includes(trimmedQ.toLocaleLowerCase());
        });
        setChannelData(demoChannel);
        setVideos(demoVideos);
        setNextPageToken(null);
      };

      try {
        if (!getIsApiConfigured()) {
          if (await loadPublicFallback()) return;
          if (seq !== requestSeq.current) return;
          applyDemoFallback();
          setSource('offline');
          setSetupRequired({
            integration: 'api',
            envVar: 'EXPO_PUBLIC_API_URL',
            hint: 'Configure EXPO_PUBLIC_API_URL para carregar canal e vídeos reais do YouTube.',
          });
          return;
        }

        const response = await youtubeService.fetchChannelVideos(id, {
          ...(trimmedQ ? { q: trimmedQ } : {}),
          order,
          ...(pageToken ? { pageToken } : {}),
          limit: 12,
        });
        if (seq !== requestSeq.current) return;

        setQuotaExceeded(Boolean(response.quotaExceeded));

        if (response.source !== 'demo' && (response.searchEnabled || response.items.length > 0)) {
          setChannelData(response.channel);
          rememberChannel(response.channel);
          rememberVideos(response.items);
          setVideos((prev) => (append ? dedupeVideos([...prev, ...response.items]) : response.items));
          setNextPageToken(response.nextPageToken);
          setSource(response.source);
          setSetupRequired(response.setupRequired);
          return;
        }

        if (await loadPublicFallback()) return;
        if (seq !== requestSeq.current) return;

        setChannelData(response.channel);
        rememberChannel(response.channel);
        setNextPageToken(response.nextPageToken);
        setSource(response.source);
        setSetupRequired(response.setupRequired);
        if (response.items.length > 0) {
          rememberVideos(response.items);
          setVideos((prev) => (append ? dedupeVideos([...prev, ...response.items]) : response.items));
        } else if (!append) {
          applyDemoFallback();
        }
      } catch (caught) {
        if (seq !== requestSeq.current) return;
        const quota = isQuotaExceededError(caught);
        if (quota) setQuotaExceeded(true);

        if (await loadPublicFallback()) {
          if (quota) {
            setError('Cota diária da YouTube Data API esgotada. Tente novamente após a renovação diária.');
          }
          return;
        }
        if (seq !== requestSeq.current) return;

        if (quota) {
          setError('Cota diária da YouTube Data API esgotada. Tente novamente após a renovação diária.');
        } else {
          setError(caught instanceof Error ? caught.message : 'Canal indisponível.');
        }
        if (!append) applyDemoFallback();
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [id, query, order, rememberChannel, rememberVideos],
  );

  useEffect(() => {
    const delay = query.trim().length > 0 ? 450 : 0;
    const timer = setTimeout(() => {
      void loadChannelVideos();
    }, delay);
    return () => clearTimeout(timer);
  }, [id, query, order]);

  if (!channel && loading) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <Loader label="Carregando canal…" />
      </Screen>
    );
  }

  if (!channel) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Canal não encontrado" description={error ?? 'Este canal não está disponível.'} />
      </Screen>
    );
  }

  return (
    <Screen keyboard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="caption" color={colors.textMuted}>Canal</Text>
      </View>

      <View style={{ alignItems: 'center', gap: 8, marginTop: 14 }}>
        <Avatar name={channel.name} size={64} {...(channel.avatarUrl ? { uri: channel.avatarUrl } : {})} />
        <Text variant="heading" align="center">{channel.name}</Text>
        <Text variant="caption" color={colors.textMuted}>
          {channel.handle ?? ''}
          {channel.subscriberCount !== undefined ? ` · ${formatCompact(channel.subscriberCount)} inscritos` : ''}
          {channel.videoCount !== undefined ? ` · ${formatCompact(channel.videoCount)} vídeos` : ''}
        </Text>
        {channel.description ? (
          <Text variant="small" color={colors.textMuted} align="center" style={{ maxWidth: 340 }}>
            {channel.description}
          </Text>
        ) : null}
      </View>

      <View style={{ marginTop: 14 }}>
        <SwitchRow
          title="Priorizar este canal"
          description="Mais peso nas recomendações."
          value={preferences.trustedChannelIds.includes(channel.id)}
          onValueChange={() => toggleTrusted(channel.id)}
        />
        <SwitchRow
          title="Ocultar este canal"
          description="Some das recomendações e buscas."
          value={preferences.hiddenChannelIds.includes(channel.id)}
          onValueChange={() => toggleHidden(channel.id)}
        />
      </View>

      <View style={{ marginTop: 16, gap: 10 }}>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisar neste canal…"
          left={<Search size={15} color={colors.textMuted} strokeWidth={1.5} />}
          returnKeyType="search"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ORDERS.map((item) => (
            <Chip key={item.id} label={item.label} selected={order === item.id} onPress={() => setOrder(item.id)} />
          ))}
        </View>
      </View>

      {quotaExceeded ? (
        <View style={{ marginTop: 14 }}>
          <Notice
            tone="attention"
            title="Cota diária do YouTube esgotada"
            body={error ?? 'Exibindo vídeos já em cache do canal quando disponíveis.'}
          />
        </View>
      ) : null}

      {!quotaExceeded && setupRequired && source !== 'youtube' && source !== 'youtube_public' && source !== 'catalog' ? (
        <View style={{ marginTop: 14 }}>
          <Notice
            title="YouTube não conectado"
            body={`${setupRequired.hint} Variável: ${setupRequired.envVar}.`}
          />
        </View>
      ) : null}

      {!quotaExceeded && error ? (
        <View style={{ marginTop: 14 }}>
          <Notice title="Não foi possível carregar vídeos" body={error} />
        </View>
      ) : null}

      <View style={{ marginTop: 20 }}>
        <Text variant="micro" color={colors.textMuted}>
          {query.trim() ? 'RESULTADOS NO CANAL' : 'CONTEÚDOS DO CANAL'}
        </Text>
        {loading ? <Loader label="Buscando vídeos do canal…" /> : null}
        <View style={{ marginTop: 6 }}>
          {videos.map((video) => (
            <VideoRow
              key={video.id}
              video={video}
              progress={
                progress[video.id] && progress[video.id]!.durationSeconds > 0
                  ? progress[video.id]!.positionSeconds / progress[video.id]!.durationSeconds
                  : undefined
              }
              saved={savedVideos.some((entry) => entry.videoId === video.id)}
              onToggleSave={() => toggleSaved(video.id)}
              onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
            />
          ))}
        </View>
        {videos.length === 0 && !loading ? (
          <Text variant="caption" color={colors.textMuted} style={{ marginTop: 10 }}>
            Nenhum vídeo encontrado para este canal.
          </Text>
        ) : null}
        {nextPageToken ? (
          <Button
            label={loadingMore ? 'Carregando…' : 'Carregar mais'}
            variant="secondary"
            size="sm"
            disabled={loadingMore}
            onPress={() => void loadChannelVideos(nextPageToken, true)}
            style={{ marginTop: 12 }}
          />
        ) : null}
      </View>
    </Screen>
  );
}
