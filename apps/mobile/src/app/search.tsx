import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { CATEGORIES, CHANNELS, categoryLabel } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';
import { useContentStore } from '@/state/content';
import { useVideosStore } from '@/state/videos';
import { getIsApiConfigured } from '@/services/apiClient';
import { searchChannels } from '@/services/contentApi';
import { publicChannelsMatching, resolvePublicVideo, searchPublicYoutube } from '@/services/youtubePublic';
import {
  isQuotaExceededError,
  youtubeService,
  type MindVideo,
  type VideoDuration,
  type VideoOrder,
  type YoutubeSetupRequired,
} from '@/services/youtubeService';

const TYPES = [
  { id: 'all', label: 'Tudo' },
  { id: 'videos', label: 'Vídeos' },
  { id: 'channels', label: 'Canais' },
  { id: 'topics', label: 'Temas' },
  { id: 'educational', label: 'Educativos' },
];

const SUGGESTIONS = ['Nietzsche', 'Filosofia', 'Aprendizado', 'Astronomia', 'Entropia', 'Comunicação', 'Finanças', 'IA'];

const ORDERS: { id: VideoOrder; label: string }[] = [
  { id: 'relevance', label: 'Relevância' },
  { id: 'date', label: 'Recentes' },
  { id: 'viewCount', label: 'Mais vistos' },
];

const DURATIONS: { id: VideoDuration; label: string }[] = [
  { id: 'any', label: 'Qualquer duração' },
  { id: 'short', label: 'Curtos (<4 min)' },
  { id: 'medium', label: 'Médios (4–20 min)' },
  { id: 'long', label: 'Longos (>20 min)' },
];

type PublishedFilter = 'any' | 'day' | 'week' | 'month' | 'year';

const PUBLISHED_OPTIONS: { id: PublishedFilter; label: string }[] = [
  { id: 'any', label: 'Qualquer data' },
  { id: 'day', label: 'Últimas 24h' },
  { id: 'week', label: 'Última semana' },
  { id: 'month', label: 'Último mês' },
  { id: 'year', label: 'Último ano' },
];

const EDUCATIONAL_KINDS = new Set(['educational', 'documentary', 'analysis', 'tutorial', 'class', 'reflection']);

function resolvePublishedAfter(filter: PublishedFilter): string | undefined {
  if (filter === 'any') return undefined;
  const now = Date.now();
  const ms: Record<Exclude<PublishedFilter, 'any'>, number> = {
    day: 86_400_000,
    week: 7 * 86_400_000,
    month: 30 * 86_400_000,
    year: 365 * 86_400_000,
  };
  return new Date(now - ms[filter]).toISOString();
}

function dedupeVideos(items: MindVideo[]): MindVideo[] {
  const seen = new Set<string>();
  return items.filter((video) => {
    if (seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
}

function extractYoutubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtube\.com\/watch\?(?:[^#]*&)?v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(trimmed);
    if (match?.[1]) return match[1];
  }
  return null;
}

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [panel, setPanel] = useState(false);
  const [educationalOnly, setEducationalOnly] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);
  const [order, setOrder] = useState<VideoOrder>('relevance');
  const [duration, setDuration] = useState<VideoDuration>('any');
  const [publishedFilter, setPublishedFilter] = useState<PublishedFilter>('any');

  const [results, setResults] = useState<MindVideo[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [source, setSource] = useState<'youtube' | 'youtube_public' | 'catalog' | 'demo' | 'unconfigured'>('unconfigured');
  const [searchEnabled, setSearchEnabled] = useState(true);
  const [setupRequired, setSetupRequired] = useState<YoutubeSetupRequired | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string>();

  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);

  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const progress = useLibraryStore((state) => state.progress);
  const recentSearches = useContentStore((state) => state.recentSearches);
  const rememberSearch = useContentStore((state) => state.rememberSearch);
  const clearSearches = useContentStore((state) => state.clearSearches);
  const rememberVideos = useVideosStore((state) => state.rememberVideos);
  const rememberChannel = useVideosStore((state) => state.rememberChannel);

  const requestSeq = useRef(0);
  const term = query.trim();
  const hasCategoryFilter = categoryId !== 'all';
  const hasSearchCriteria = term.length >= 2 || hasCategoryFilter;

  const publishedAfter = useMemo(() => resolvePublishedAfter(publishedFilter), [publishedFilter]);

  const executeSearch = useCallback(
    async (pageToken?: string, append = false) => {
      if (!hasSearchCriteria) return;

      const seq = ++requestSeq.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);
      setQuotaExceeded(false);

      const directYoutubeId = !append && term.length >= 2 ? extractYoutubeVideoId(term) : null;
      const resolveDirectVideo = async (): Promise<MindVideo | null> => {
        if (!directYoutubeId) return null;
        try {
          return await resolvePublicVideo(`yt-${directYoutubeId}`);
        } catch {
          return null;
        }
      };

      const loadPublicFallback = async (directVideo: MindVideo | null): Promise<boolean> => {
        if (append) return false;
        try {
          const publicItems = await searchPublicYoutube({
            ...(term.length >= 2 ? { q: term } : {}),
            ...(hasCategoryFilter ? { categoryId } : {}),
            order,
            limit: 16,
          });
          if (seq !== requestSeq.current) return true;
          const combined = directVideo ? dedupeVideos([directVideo, ...publicItems]) : publicItems;
          if (combined.length > 0) {
            rememberVideos(combined);
            setResults(combined);
            setSource('youtube_public');
            setSearchEnabled(true);
            setSetupRequired(null);
            setNextPageToken(null);
            return true;
          }
        } catch {
          if (seq !== requestSeq.current) return true;
          if (directVideo) {
            rememberVideos([directVideo]);
            setResults([directVideo]);
            setSource('youtube_public');
            setSearchEnabled(true);
            setSetupRequired(null);
            setNextPageToken(null);
            return true;
          }
        }
        return false;
      };

      try {
        const directVideoPromise = resolveDirectVideo();

        if (!getIsApiConfigured()) {
          const directVideo = await directVideoPromise;
          if (seq !== requestSeq.current) return;
          if (await loadPublicFallback(directVideo)) return;
          if (seq !== requestSeq.current) return;
          setResults([]);
          setNextPageToken(null);
          setSource('unconfigured');
          setSearchEnabled(true);
          setSetupRequired({
            integration: 'api',
            envVar: 'EXPO_PUBLIC_API_URL',
            hint: 'Configure EXPO_PUBLIC_API_URL apontando para o backend MIND para pesquisar todo o YouTube.',
          });
          return;
        }

        const response = await youtubeService.searchVideos({
          ...(term.length >= 2 ? { q: term } : {}),
          ...(hasCategoryFilter ? { categoryId } : {}),
          order,
          duration,
          ...(publishedAfter ? { publishedAfter } : {}),
          ...(pageToken ? { pageToken } : {}),
          limit: 12,
        });
        const directVideo = await directVideoPromise;

        if (seq !== requestSeq.current) return;

        setQuotaExceeded(Boolean(response.quotaExceeded));

        if ((response.source === 'youtube' || response.source === 'catalog') && response.searchEnabled) {
          const merged = directVideo ? dedupeVideos([directVideo, ...response.items]) : response.items;
          rememberVideos(merged);
          setResults((prev) => (append ? dedupeVideos([...prev, ...merged]) : merged));
          setSource(response.source);
          setSearchEnabled(response.searchEnabled);
          setSetupRequired(response.setupRequired);
          setNextPageToken(response.nextPageToken);
          return;
        }

        if (await loadPublicFallback(directVideo)) return;
        if (seq !== requestSeq.current) return;

        setSource(response.source);
        setSearchEnabled(response.searchEnabled);
        setSetupRequired(response.setupRequired);
        setNextPageToken(response.nextPageToken);
        if (!append) setResults([]);
      } catch (caught) {
        if (seq !== requestSeq.current) return;
        const directVideo = await resolveDirectVideo();
        if (seq !== requestSeq.current) return;
        const quota = isQuotaExceededError(caught);
        if (quota) setQuotaExceeded(true);

        if (await loadPublicFallback(directVideo)) {
          if (quota) {
            setError(
              'Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária; o restante do MIND continua funcionando.',
            );
          }
          return;
        }
        if (seq !== requestSeq.current) return;

        if (quota) {
          setError(
            'Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária; o restante do MIND continua funcionando.',
          );
        } else {
          setError(caught instanceof Error ? caught.message : 'Não foi possível concluir a busca no YouTube.');
        }
        if (!append) {
          setResults([]);
          setNextPageToken(null);
        }
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [hasSearchCriteria, term, hasCategoryFilter, categoryId, order, duration, publishedAfter, rememberVideos],
  );

  useEffect(() => {
    if (!hasSearchCriteria) {
      setResults([]);
      setNextPageToken(null);
      setError(undefined);
      setQuotaExceeded(false);
      setSetupRequired(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      void executeSearch();
    }, 450);

    return () => clearTimeout(timer);
  }, [hasSearchCriteria, term, categoryId, order, duration, publishedAfter]);

  useEffect(() => {
    if (term.length < 2) {
      setChannels([]);
      setChannelsLoading(false);
      return;
    }

    const fallbackPublicChannels = () => {
      const publicChannels = publicChannelsMatching(term, 8);
      publicChannels.forEach(rememberChannel);
      setChannels(publicChannels);
    };

    if (!getIsApiConfigured()) {
      fallbackPublicChannels();
      setChannelsLoading(false);
      return;
    }

    let alive = true;
    const timer = setTimeout(() => {
      setChannelsLoading(true);
      searchChannels(term)
        .then((response) => {
          if (!alive) return;
          if (response.items.length > 0) {
            response.items.forEach(rememberChannel);
            setChannels(response.items);
          } else {
            fallbackPublicChannels();
          }
        })
        .catch(() => {
          if (alive) fallbackPublicChannels();
        })
        .finally(() => {
          if (alive) setChannelsLoading(false);
        });
    }, 450);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [term, rememberChannel]);

  const effectiveEducationalOnly = educationalOnly || type === 'educational';

  const videos = useMemo(
    () =>
      results.filter((video) => {
        if (effectiveEducationalOnly && !EDUCATIONAL_KINDS.has(video.kind)) return false;
        if (hideWatched && progress[video.id]) return false;
        return true;
      }),
    [results, effectiveEducationalOnly, hideWatched, progress],
  );

  const topics = useMemo(
    () =>
      term.length >= 2
        ? CATEGORIES.filter((category) => category.label.toLocaleLowerCase().includes(term.toLocaleLowerCase()))
        : [],
    [term],
  );

  const showVideos = type === 'all' || type === 'videos' || type === 'educational';
  const showChannels = type === 'all' || type === 'channels';
  const showTopics = type === 'all' || type === 'topics';

  const activeFiltersCount =
    (categoryId !== 'all' ? 1 : 0) +
    (duration !== 'any' ? 1 : 0) +
    (order !== 'relevance' ? 1 : 0) +
    (publishedFilter !== 'any' ? 1 : 0) +
    (educationalOnly ? 1 : 0) +
    (hideWatched ? 1 : 0);

  const nothing =
    hasSearchCriteria &&
    !loading &&
    !quotaExceeded &&
    !error &&
    searchEnabled &&
    videos.length === 0 &&
    channels.length === 0 &&
    topics.length === 0;

  const runSearch = (value: string) => {
    setQuery(value);
    rememberSearch(value);
  };

  return (
    <Screen keyboard contentStyle={{ paddingBottom: 28 }}>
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <SlidersHorizontal
                    size={16}
                    color={activeFiltersCount > 0 ? colors.text : colors.textSecondary}
                    strokeWidth={1.5}
                  />
                  {activeFiltersCount > 0 ? (
                    <Text variant="micro" color={colors.text}>{activeFiltersCount}</Text>
                  ) : null}
                </View>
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
        {categoryId !== 'all' ? (
          <Chip label={`Tema: ${categoryLabel(categoryId)} ×`} selected onPress={() => setCategoryId('all')} />
        ) : null}
      </View>

      {quotaExceeded ? (
        <View style={{ marginTop: 16 }}>
          <Notice
            tone="attention"
            title="Cota diária do YouTube atingida"
            body={
              error ??
              'A cota diária da YouTube Data API foi esgotada. Tente novamente após a renovação diária; seus vídeos salvos e notas continuam disponíveis.'
            }
          />
        </View>
      ) : null}

      {!quotaExceeded &&
      hasSearchCriteria &&
      source !== 'youtube' &&
      source !== 'catalog' &&
      !(source === 'youtube_public' && results.length > 0) &&
      (!getIsApiConfigured() || setupRequired || !searchEnabled) ? (
        <View style={{ marginTop: 16 }}>
          <Notice
            title={!getIsApiConfigured() ? 'API do MIND não configurada' : 'Chave do YouTube ausente no servidor'}
            body={
              setupRequired
                ? `${setupRequired.hint} Variável: ${setupRequired.envVar}.`
                : 'A busca real no YouTube exige conexão com o backend MIND e YOUTUBE_API_KEY configurada.'
            }
          />
        </View>
      ) : null}

      {!quotaExceeded && error ? (
        <View style={{ marginTop: 12 }}>
          <Notice title="Não foi possível concluir a busca" body={error} />
        </View>
      ) : null}

      {!hasSearchCriteria ? (
        <View style={{ marginTop: 28, gap: 22 }}>
          {!getIsApiConfigured() ? (
            <Text variant="caption" color={colors.textMuted}>
              Buscando nos canais curados via feeds públicos do YouTube ou cole qualquer link/ID do YouTube.
            </Text>
          ) : null}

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
            <Text variant="micro" color={colors.textMuted}>TEMAS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.slice(0, 8).map((cat) => (
                <Chip key={cat.id} label={cat.label} onPress={() => setCategoryId(cat.id)} />
              ))}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>EXEMPLOS LOCAIS (DEMONSTRAÇÃO)</Text>
            {CHANNELS.slice(0, 3).map((channel) => (
              <Pressable
                key={channel.id}
                onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.id } })}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.line,
                }}
              >
                <Avatar name={channel.name} size={34} />
                <View style={{ flex: 1 }}>
                  <Text variant="small">{channel.name}</Text>
                  <Text variant="caption" color={colors.textMuted}>{channel.handle}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <View style={{ marginTop: 24, gap: 24 }}>
          {loading ? <Loader label="Buscando no YouTube…" /> : null}

          {showVideos && videos.length > 0 ? (
            <View>
              <SectionHeader
                title="Vídeos"
                subtitle={`${videos.length}${nextPageToken ? '+' : ''} resultados${
                  source === 'youtube'
                    ? ' oficiais do YouTube'
                    : source === 'youtube_public'
                      ? ' reais do YouTube'
                      : ' do catálogo'
                }`}
              />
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
              {nextPageToken ? (
                <Button
                  label={loadingMore ? 'Carregando…' : 'Carregar mais'}
                  variant="secondary"
                  size="sm"
                  disabled={loadingMore}
                  onPress={() => void executeSearch(nextPageToken, true)}
                  style={{ marginTop: 12 }}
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
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.line,
                  }}
                >
                  <Avatar name={channel.name} size={36} {...(channel.avatarUrl ? { uri: channel.avatarUrl } : {})} />
                  <View style={{ flex: 1 }}>
                    <Text variant="small">{channel.name}</Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {channel.description ?? channel.handle ?? ''}
                    </Text>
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
                  <Chip key={topic.id} label={topic.label} onPress={() => setCategoryId(topic.id)} />
                ))}
              </View>
            </View>
          ) : null}

          {nothing ? (
            <View style={{ paddingVertical: 24, gap: 8 }}>
              <Text variant="bodyStrong">Nada encontrado para “{term || categoryLabel(categoryId)}”.</Text>
              <Text variant="small" color={colors.textMuted}>
                Tente outro termo, outra categoria ou ajuste os filtros.
              </Text>
            </View>
          ) : null}
        </View>
      )}

      <Sheet visible={panel} onClose={() => setPanel(false)} title="Filtros de busca">
        <View style={{ gap: 16 }}>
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
            <Text variant="micro" color={colors.textMuted}>CATEGORIA</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label="Todas" selected={categoryId === 'all'} onPress={() => setCategoryId('all')} />
              {CATEGORIES.slice(0, 12).map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  selected={categoryId === item.id}
                  onPress={() => setCategoryId(item.id)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>ORDENAR POR</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ORDERS.map((item) => (
                <Chip key={item.id} label={item.label} selected={order === item.id} onPress={() => setOrder(item.id)} />
              ))}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>DURAÇÃO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DURATIONS.map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  selected={duration === item.id}
                  onPress={() => setDuration(item.id)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>DATA DE PUBLICAÇÃO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PUBLISHED_OPTIONS.map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  selected={publishedFilter === item.id}
                  onPress={() => setPublishedFilter(item.id)}
                />
              ))}
            </View>
          </View>

          <Button label="Aplicar" fullWidth onPress={() => setPanel(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}
