import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, Search as SearchIcon, SlidersHorizontal } from 'lucide-react-native';
import type { Channel } from '@mind/core';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Field } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Chip';
import { Avatar } from '@/components/ui/Avatar';
import { VideoRow } from '@/components/content/VideoCards';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Sheet } from '@/components/ui/Sheet';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { CATEGORIES, CHANNELS } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';
import { useContentStore } from '@/state/content';
import { isApiConfigured } from '@/services/apiClient';
import { searchChannels } from '@/services/contentApi';
import { publicChannelsMatching } from '@/services/youtubePublic';
import { useVideoSearch } from '@/features/content/useVideoSearch';

const TYPES = [
  { id: 'all', label: 'Tudo' },
  { id: 'videos', label: 'Vídeos' },
  { id: 'channels', label: 'Canais' },
  { id: 'topics', label: 'Temas' },
  { id: 'educational', label: 'Educativos' },
];

const SUGGESTIONS = ['Nietzsche', 'Filosofia', 'Aprendizado', 'Astronomia', 'Entropia', 'Comunicação', 'Finanças', 'IA'];
const ORDERS = [
  { id: 'relevance', label: 'Relevância' },
  { id: 'date', label: 'Recentes' },
  { id: 'viewCount', label: 'Mais vistos' },
];
const DURATIONS = [
  { id: 'any', label: 'Qualquer duração' },
  { id: 'short', label: 'Curtos' },
  { id: 'medium', label: 'Médios' },
  { id: 'long', label: 'Longos' },
];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [panel, setPanel] = useState(false);
  const [educationalOnly, setEducationalOnly] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);
  const [order, setOrder] = useState<'relevance' | 'date' | 'viewCount'>('relevance');
  const [duration, setDuration] = useState<'any' | 'short' | 'medium' | 'long'>('any');
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);

  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const progress = useLibraryStore((state) => state.progress);
  const recentSearches = useContentStore((state) => state.recentSearches);
  const rememberSearch = useContentStore((state) => state.rememberSearch);
  const clearSearches = useContentStore((state) => state.clearSearches);
  const cacheChannel = useContentStore((state) => state.cacheChannel);

  const term = query.trim();
  const hasQuery = term.length >= 2;

  const search = useVideoSearch({
    ...(hasQuery ? { q: term } : {}),
    order,
    duration,
    enabled: hasQuery,
    limit: 12,
  });

  useEffect(() => {
    if (!hasQuery) {
      setChannels([]);
      return;
    }
    const timer = setTimeout(() => {
      const demoMatches = CHANNELS.filter((channel) =>
        `${channel.name} ${channel.handle ?? ''}`.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
      );
      const localMatches = [...publicChannelsMatching(term), ...demoMatches];
      if (!isApiConfigured) {
        setChannels(localMatches);
        return;
      }
      setChannelsLoading(true);
      searchChannels(term)
        .then((response) => {
          response.items.forEach(cacheChannel);
          setChannels(response.items.length > 0 ? response.items : localMatches);
        })
        .catch(() => setChannels(localMatches))
        .finally(() => setChannelsLoading(false));
    }, 450);
    return () => clearTimeout(timer);
  }, [term, hasQuery, cacheChannel]);

  const videos = useMemo(
    () =>
      search.items.filter((video) => {
        if (educationalOnly && !['educational', 'documentary', 'analysis', 'tutorial', 'class', 'reflection'].includes(video.kind)) {
          return false;
        }
        if (hideWatched && progress[video.id]) return false;
        return true;
      }),
    [search.items, educationalOnly, hideWatched, progress],
  );

  const topics = useMemo(
    () => (hasQuery ? CATEGORIES.filter((category) => category.label.toLocaleLowerCase().includes(term.toLocaleLowerCase())) : []),
    [term, hasQuery],
  );

  const showVideos = type === 'all' || type === 'videos' || type === 'educational';
  const showChannels = type === 'all' || type === 'channels';
  const showTopics = type === 'all' || type === 'topics';
  const nothing =
    hasQuery &&
    videos.length === 0 &&
    channels.length === 0 &&
    topics.length === 0 &&
    !search.loading;

  const runSearch = (value: string) => {
    setQuery(value);
    rememberSearch(value);
  };

  return (
    <Screen keyboard contentStyle={{ paddingBottom: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Voltar">
          <ChevronLeft size={22} color={colors.text} strokeWidth={1.5} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Field
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="Pesquisar vídeos, assuntos..."
            left={<SearchIcon size={16} color={colors.textMuted} strokeWidth={1.5} />}
            right={
              <Pressable onPress={() => setPanel(true)} hitSlop={10} accessibilityLabel="Filtros de busca">
                <SlidersHorizontal size={16} color={colors.textSecondary} strokeWidth={1.5} />
              </Pressable>
            }
            returnKeyType="search"
            onSubmitEditing={() => runSearch(query)}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {TYPES.map((item) => (
          <Chip key={item.id} label={item.label} selected={type === item.id} onPress={() => setType(item.id)} />
        ))}
      </View>

      {search.setupRequired && search.source !== 'youtube_public' && search.source !== 'youtube' ? (
        <View style={{ marginTop: 16 }}>
          <Notice
            title="YouTube não conectado"
            body={`${search.setupRequired.hint} Variável: ${search.setupRequired.envVar}.`}
          />
        </View>
      ) : null}

      {hasQuery && search.source === 'youtube_public' ? (
        <Text variant="caption" color={colors.textMuted} style={{ marginTop: 12 }}>
          Vídeos reais do YouTube dos canais acompanhados (feeds públicos). Para buscar em todo o YouTube, configure YOUTUBE_API_KEY no servidor.
        </Text>
      ) : null}

      {search.error ? (
        <View style={{ marginTop: 12 }}>
          <Notice
            title="A busca real falhou"
            body={`${search.error}${search.usingDemo ? ' Mostrando o catálogo de demonstração.' : ''}`}
          />
        </View>
      ) : null}

      {!hasQuery ? (
        <View style={{ marginTop: 28, gap: 20 }}>
          {recentSearches.length > 0 ? (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="micro" color={colors.textMuted}>BUSCAS RECENTES</Text>
                <Pressable onPress={clearSearches}>
                  <Text variant="caption" color={colors.textMuted}>limpar</Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {recentSearches.map((item) => (
                  <Chip key={item} label={item} onPress={() => setQuery(item)} />
                ))}
              </View>
            </View>
          ) : null}
          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>SUGESTÕES</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map((suggestion) => (
                <Chip key={suggestion} label={suggestion} onPress={() => runSearch(suggestion)} />
              ))}
            </View>
          </View>
          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>CANAIS</Text>
            {CHANNELS.slice(0, 4).map((channel) => (
              <Pressable
                key={channel.id}
                onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}
              >
                <Avatar name={channel.name} size={34} />
                <View style={{ flex: 1 }}>
                  <Text variant="small">{channel.name}</Text>
                  <Text variant="caption" color={colors.textMuted}>{channel.handle}</Text>
                </View>
              </Pressable>
            ))}
          </View>
          <Text variant="caption" color={colors.textMuted}>
            {isApiConfigured
              ? 'A busca usa a YouTube Data API oficial através do backend MIND. Sem chave no servidor, o app mostra vídeos reais dos canais acompanhados via feeds públicos do YouTube.'
              : 'Sem backend configurado, o app mostra vídeos reais do YouTube dos canais acompanhados via feeds públicos. Nada é baixado ou raspado; a reprodução é o player oficial.'}
          </Text>
        </View>
      ) : (
        <View style={{ marginTop: 24, gap: 24 }}>
          {search.loading ? <Loader label="Buscando no YouTube…" /> : null}

          {showVideos && videos.length > 0 ? (
            <View>
              <SectionHeader
                title="Vídeos"
                subtitle={`${videos.length}${search.hasMore ? '+' : ''} resultados${
                  search.usingDemo
                    ? ' de demonstração'
                    : search.source === 'youtube_public'
                      ? ' do YouTube (canais acompanhados)'
                      : ' do YouTube'
                }`}
              />
              <View style={{ marginTop: 6 }}>
                {videos.map((video) => (
                  <VideoRow
                    key={video.id}
                    video={video}
                    saved={savedVideos.some((entry) => entry.videoId === video.id)}
                    onToggleSave={() => toggleSaved(video.id)}
                    onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
                  />
                ))}
              </View>
              {search.hasMore ? (
                <Button
                  label={search.loadingMore ? 'Carregando…' : 'Carregar mais'}
                  variant="secondary"
                  size="sm"
                  disabled={search.loadingMore}
                  onPress={search.loadMore}
                  style={{ marginTop: 10 }}
                />
              ) : null}
            </View>
          ) : null}

          {showChannels && (channels.length > 0 || channelsLoading) ? (
            <View style={{ gap: 4 }}>
              <SectionHeader title="Canais" />
              {channelsLoading ? <Loader label="Buscando canais…" /> : null}
              {channels.map((channel) => (
                <Pressable
                  key={channel.id}
                  onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.id } })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}
                >
                  <Avatar name={channel.name} size={36} {...(channel.avatarUrl ? { uri: channel.avatarUrl } : {})} />
                  <View style={{ flex: 1 }}>
                    <Text variant="small">{channel.name}</Text>
                    <Text variant="caption" color={colors.textMuted}>{channel.description ?? channel.handle ?? ''}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}

          {showTopics && topics.length > 0 ? (
            <View style={{ gap: 10 }}>
              <SectionHeader title="Temas" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {topics.map((topic) => (
                  <Chip key={topic.id} label={topic.label} onPress={() => setQuery(topic.label)} />
                ))}
              </View>
            </View>
          ) : null}

          {nothing ? (
            <View style={{ paddingVertical: 24, gap: 8 }}>
              <Text variant="bodyStrong">Nada encontrado para “{term}”.</Text>
              <Text variant="small" color={colors.textMuted}>
                Tente outro termo, uma categoria ou remova os filtros.
              </Text>
            </View>
          ) : null}
        </View>
      )}

      <Sheet visible={panel} onClose={() => setPanel(false)} title="Filtros de busca">
        <View style={{ gap: 12 }}>
          <SwitchRow
            title="Somente educativos"
            description="Aulas, documentários, análises e tutoriais."
            value={educationalOnly}
            onValueChange={setEducationalOnly}
          />
          <SwitchRow
            title="Ocultar já assistidos"
            description="Remove vídeos com progresso registrado."
            value={hideWatched}
            onValueChange={setHideWatched}
          />
          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>ORDENAR POR</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ORDERS.map((item) => (
                <Chip key={item.id} label={item.label} selected={order === item.id} onPress={() => setOrder(item.id as typeof order)} />
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>DURAÇÃO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DURATIONS.map((item) => (
                <Chip key={item.id} label={item.label} selected={duration === item.id} onPress={() => setDuration(item.id as typeof duration)} />
              ))}
            </View>
          </View>
          <Button label="Fechar" fullWidth onPress={() => setPanel(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}
