import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Link2, Plus, Search, SlidersHorizontal, Tv, X } from 'lucide-react-native';
import { recommend } from '@mind/core';
import { colors, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { AppHeader } from '@/components/ui/AppHeader';
import { Text } from '@/components/ui/Text';
import { Field } from '@/components/ui/Field';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { VideoPoster, VideoRow } from '@/components/content/VideoCards';
import { Sheet } from '@/components/ui/Sheet';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { Button } from '@/components/ui/Button';
import { CATEGORIES, CHANNELS, VIDEOS, categoryLabel } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useSessionStore } from '@/state/session';
import { useVideosStore } from '@/state/videos';
import { getIsApiConfigured } from '@/services/apiClient';
import { searchPublicYoutube } from '@/services/youtubePublic';
import {
  isQuotaExceededError,
  youtubeService,
  type MindVideo,
  type VideoDuration,
  type YoutubeSetupRequired,
} from '@/services/youtubeService';

const EXPLORE_SECTIONS = [
  { id: 'recommended', label: 'Recomendados' },
  { id: 'philosophy', label: 'Filosofia' },
  { id: 'science', label: 'Ciência' },
  { id: 'psychology', label: 'Psicologia' },
  { id: 'history', label: 'História' },
  { id: 'technology', label: 'Tecnologia' },
  { id: 'documentary', label: 'Documentários' },
  { id: 'education', label: 'Aprendizado' },
];

const KINDS = [
  { id: 'all', label: 'Todos' },
  { id: 'educational', label: 'Educativos' },
  { id: 'reflection', label: 'Reflexões' },
  { id: 'documentary', label: 'Documentários' },
  { id: 'tutorial', label: 'Tutoriais' },
  { id: 'analysis', label: 'Análises' },
  { id: 'class', label: 'Aulas' },
  { id: 'interview', label: 'Entrevistas' },
  { id: 'entertainment', label: 'Entretenimento' },
  { id: 'gameplay', label: 'Gameplay' },
  { id: 'music', label: 'Música' },
];

const DURATIONS: { id: VideoDuration; label: string }[] = [
  { id: 'any', label: 'Qualquer duração' },
  { id: 'short', label: 'Até 4 min' },
  { id: 'medium', label: '4–20 min' },
  { id: 'long', label: 'Mais de 20 min' },
];

const INITIAL_EXPLORE_LIMIT = 8;
const MAX_EXPLORE_LIMIT = 20;

function dedupeVideos(items: MindVideo[]): MindVideo[] {
  const seen = new Set<string>();
  return items.filter((video) => {
    if (seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
}

export default function ExploreScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const preferences = useProfileStore((state) => state.preferences);
  const toggleFavoriteCategory = useProfileStore((state) => state.toggleFavoriteCategory);
  const toggleHiddenCategory = useProfileStore((state) => state.toggleHiddenCategory);
  const toggleHiddenChannel = useProfileStore((state) => state.toggleHiddenChannel);
  const toggleTrustedChannel = useProfileStore((state) => state.toggleTrustedChannel);
  const setBlockedKeywords = useProfileStore((state) => state.setBlockedKeywords);
  const setPreferences = useProfileStore((state) => state.setPreferences);
  const coins = useEconomyStore((state) => state.economy.coins);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const progress = useLibraryStore((state) => state.progress);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const sessionStatus = useSessionStore((state) => state.status);
  const rememberVideos = useVideosStore((state) => state.rememberVideos);

  const [query, setQuery] = useState('');
  const [section, setSection] = useState('recommended');
  const [kind, setKind] = useState('all');
  const [duration, setDuration] = useState<VideoDuration>('any');
  const [panel, setPanel] = useState(false);
  const [keyword, setKeyword] = useState('');

  const [exploreLimit, setExploreLimit] = useState(INITIAL_EXPLORE_LIMIT);
  const [items, setItems] = useState<MindVideo[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [exploreHasMore, setExploreHasMore] = useState(false);
  const [source, setSource] = useState<'youtube' | 'youtube_public' | 'catalog' | 'demo' | 'offline'>('offline');
  const [setupRequired, setSetupRequired] = useState<YoutubeSetupRequired | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string>();

  const requestSeq = useRef(0);
  const trimmedQuery = query.trim();
  const isSearchMode = trimmedQuery.length >= 2;
  const activeCategoryId = section === 'recommended' ? undefined : section;

  useEffect(() => {
    setExploreLimit(INITIAL_EXPLORE_LIMIT);
    setNextPageToken(null);
  }, [section, trimmedQuery, duration]);

  const demoCategoryItems = useMemo(
    () =>
      VIDEOS.filter((video) => {
        if (activeCategoryId) {
          const matchesCat =
            activeCategoryId === 'documentary'
              ? video.categoryIds.includes('documentary') || video.categoryIds.includes('documentaries')
              : video.categoryIds.includes(activeCategoryId);
          if (!matchesCat) return false;
        }
        if (trimmedQuery) {
          const hay = `${video.title} ${video.channelName} ${video.description}`.toLocaleLowerCase();
          if (!hay.includes(trimmedQuery.toLocaleLowerCase())) return false;
        }
        if (duration === 'short' && video.durationSeconds > 240) return false;
        if (duration === 'medium' && (video.durationSeconds < 240 || video.durationSeconds > 1200)) return false;
        if (duration === 'long' && video.durationSeconds < 1200) return false;
        return true;
      }),
    [activeCategoryId, trimmedQuery, duration],
  );

  const loadExplore = useCallback(
    async (limit: number, isMore = false) => {
      const seq = ++requestSeq.current;
      if (isMore) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);
      setQuotaExceeded(false);

      const loadPublicFallback = async (): Promise<boolean> => {
        try {
          const publicItems = await searchPublicYoutube({
            ...(activeCategoryId ? { categoryId: activeCategoryId } : {}),
            limit,
          });
          if (seq !== requestSeq.current) return true;
          if (publicItems.length > 0) {
            rememberVideos(publicItems);
            setItems(publicItems);
            setSource('youtube_public');
            setSetupRequired(null);
            setNextPageToken(null);
            setExploreHasMore(limit < MAX_EXPLORE_LIMIT && publicItems.length >= limit);
            return true;
          }
        } catch {
          // Network/RSS failure falls through to demo fallback.
        }
        return false;
      };

      try {
        if (!getIsApiConfigured()) {
          if (await loadPublicFallback()) return;
          if (seq !== requestSeq.current) return;
          setItems(demoCategoryItems);
          setSource('offline');
          setExploreHasMore(false);
          setNextPageToken(null);
          setSetupRequired({
            integration: 'api',
            envVar: 'EXPO_PUBLIC_API_URL',
            hint: 'Configure EXPO_PUBLIC_API_URL para carregar descobertas reais do YouTube via GET /v1/videos/explore.',
          });
          return;
        }

        const response = await youtubeService.exploreVideos({
          ...(activeCategoryId ? { categoryId: activeCategoryId } : {}),
          limit,
        });
        if (seq !== requestSeq.current) return;

        setQuotaExceeded(Boolean(response.quotaExceeded));

        if (response.items.length > 0 && response.source !== 'demo' && response.searchEnabled) {
          rememberVideos(response.items);
          setItems(response.items);
          setSource(response.source);
          setSetupRequired(response.setupRequired);
          setNextPageToken(response.nextPageToken);
          setExploreHasMore(
            Boolean(response.hasMore) ||
              (response.searchEnabled && limit < MAX_EXPLORE_LIMIT && response.items.length >= limit),
          );
          return;
        }

        if (await loadPublicFallback()) return;
        if (seq !== requestSeq.current) return;

        setSource(response.source);
        setSetupRequired(response.setupRequired);
        setNextPageToken(response.nextPageToken);
        setExploreHasMore(false);
        if (response.items.length > 0) {
          rememberVideos(response.items);
          setItems(response.items);
        } else {
          setItems(demoCategoryItems);
        }
      } catch (caught) {
        if (seq !== requestSeq.current) return;
        const quota = isQuotaExceededError(caught);
        if (quota) setQuotaExceeded(true);

        if (await loadPublicFallback()) {
          if (quota) {
            setError('Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária.');
          }
          return;
        }
        if (seq !== requestSeq.current) return;

        if (quota) {
          setError('Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária.');
        } else {
          setError(caught instanceof Error ? caught.message : 'Não foi possível carregar descobertas.');
        }
        setItems(demoCategoryItems);
        setSource('demo');
        setExploreHasMore(false);
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [activeCategoryId, demoCategoryItems, rememberVideos],
  );

  const loadSearch = useCallback(
    async (pageToken?: string, append = false) => {
      const seq = ++requestSeq.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(undefined);
      setQuotaExceeded(false);

      const loadPublicFallback = async (): Promise<boolean> => {
        if (append) return false;
        try {
          const publicItems = await searchPublicYoutube({
            ...(trimmedQuery.length >= 2 ? { q: trimmedQuery } : {}),
            ...(activeCategoryId ? { categoryId: activeCategoryId } : {}),
            limit: 16,
          });
          if (seq !== requestSeq.current) return true;
          if (publicItems.length > 0) {
            rememberVideos(publicItems);
            setItems(publicItems);
            setSource('youtube_public');
            setSetupRequired(null);
            setNextPageToken(null);
            setExploreHasMore(false);
            return true;
          }
        } catch {
          // Network/RSS failure falls through to demo fallback.
        }
        return false;
      };

      try {
        if (!getIsApiConfigured()) {
          if (await loadPublicFallback()) return;
          if (seq !== requestSeq.current) return;
          setItems(demoCategoryItems);
          setSource('offline');
          setNextPageToken(null);
          setExploreHasMore(false);
          setSetupRequired({
            integration: 'api',
            envVar: 'EXPO_PUBLIC_API_URL',
            hint: 'Configure EXPO_PUBLIC_API_URL para buscar vídeos reais do YouTube.',
          });
          return;
        }

        const response = await youtubeService.searchVideos({
          q: trimmedQuery,
          ...(activeCategoryId ? { categoryId: activeCategoryId } : {}),
          duration,
          ...(pageToken ? { pageToken } : {}),
          limit: 12,
        });
        if (seq !== requestSeq.current) return;

        setQuotaExceeded(Boolean(response.quotaExceeded));

        if ((response.source === 'youtube' || response.source === 'catalog') && response.searchEnabled) {
          rememberVideos(response.items);
          setItems((prev) => (append ? dedupeVideos([...prev, ...response.items]) : response.items));
          setSource(response.source);
          setSetupRequired(response.setupRequired);
          setNextPageToken(response.nextPageToken);
          setExploreHasMore(Boolean(response.nextPageToken));
          return;
        }

        if (await loadPublicFallback()) return;
        if (seq !== requestSeq.current) return;

        setSource(response.source);
        setSetupRequired(response.setupRequired);
        setNextPageToken(response.nextPageToken);
        setExploreHasMore(Boolean(response.nextPageToken));
        if (!append) setItems(demoCategoryItems);
      } catch (caught) {
        if (seq !== requestSeq.current) return;
        const quota = isQuotaExceededError(caught);
        if (quota) setQuotaExceeded(true);

        if (await loadPublicFallback()) {
          if (quota) {
            setError('Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária.');
          }
          return;
        }
        if (seq !== requestSeq.current) return;

        if (quota) {
          setError('Cota diária da YouTube Data API esgotada. A busca volta após a renovação diária.');
        } else {
          setError(caught instanceof Error ? caught.message : 'A busca falhou.');
        }
        if (!append) setItems(demoCategoryItems);
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [trimmedQuery, activeCategoryId, duration, demoCategoryItems, rememberVideos],
  );

  useEffect(() => {
    if (isSearchMode) {
      const timer = setTimeout(() => {
        void loadSearch();
      }, 450);
      return () => clearTimeout(timer);
    }
    void loadExplore(exploreLimit, exploreLimit > INITIAL_EXPLORE_LIMIT);
  }, [isSearchMode, trimmedQuery, activeCategoryId, duration, exploreLimit, sessionStatus]);

  const curated = useMemo(() => {
    const ranked = recommend(
      items,
      {
        favoriteCategoryIds: preferences.favoriteCategoryIds,
        hiddenCategoryIds: preferences.hiddenCategoryIds,
        hiddenChannelIds: preferences.hiddenChannelIds,
        trustedChannelIds: preferences.trustedChannelIds,
        blockedKeywords: preferences.blockedKeywords,
        hideShorts: preferences.hideShorts,
        hideKids: preferences.hideKids,
        prioritizeEducational: preferences.prioritizeEducational,
        reduceEntertainment: preferences.reduceEntertainment,
        mix: preferences.mix,
      },
      {
        watchedVideoIds: Object.keys(progress),
        likedVideoIds: savedVideos.filter((entry) => entry.list === 'favorites').map((entry) => entry.videoId),
        savedVideoIds: savedVideos.map((entry) => entry.videoId),
      },
      20,
    );
    return ranked.map((entry) => entry.video);
  }, [items, preferences, progress, savedVideos]);

  const filtered = useMemo(
    () =>
      curated.filter((video) => {
        if (kind !== 'all' && video.kind !== kind) return false;
        if (duration === 'short' && video.durationSeconds > 240) return false;
        if (duration === 'medium' && video.durationSeconds > 0 && (video.durationSeconds < 240 || video.durationSeconds > 1200)) {
          return false;
        }
        if (duration === 'long' && video.durationSeconds > 0 && video.durationSeconds < 1200) return false;
        return true;
      }),
    [curated, kind, duration],
  );

  const feature = filtered[0];
  const rest = filtered.slice(1);
  const usingDemo = source === 'demo' || source === 'offline';

  const canLoadMore = isSearchMode
    ? Boolean(nextPageToken)
    : exploreHasMore && exploreLimit < MAX_EXPLORE_LIMIT;

  const handleLoadMore = () => {
    if (loadingMore) return;
    if (isSearchMode) {
      if (nextPageToken) void loadSearch(nextPageToken, true);
    } else {
      setExploreLimit((prev) => Math.min(MAX_EXPLORE_LIMIT, prev + 6));
    }
  };

  const addKeyword = () => {
    const value = keyword.trim();
    if (!value || preferences.blockedKeywords.includes(value)) return;
    setBlockedKeywords([...preferences.blockedKeywords, value]);
    setKeyword('');
  };

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <AppHeader
          title="Explorar"
          coins={coins}
          displayName={displayName}
          onProfile={() => router.push('/profile')}
        />
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisar no MIND..."
          left={<Search size={16} color={colors.textMuted} strokeWidth={1.5} />}
          right={
            <Pressable onPress={() => setPanel(true)} hitSlop={10} accessibilityLabel="Abrir filtros">
              <SlidersHorizontal size={16} color={colors.textSecondary} strokeWidth={1.5} />
            </Pressable>
          }
        />

        <View style={styles.quietLinks}>
          <Pressable
            onPress={() => router.push('/my-channels')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.quietLink, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Tv size={13} color={colors.textSecondary} strokeWidth={1.5} />
            <Text variant="caption" color={colors.textSecondary}>Meus canais</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/youtube-connect')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.quietLink, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Link2 size={13} color={colors.textMuted} strokeWidth={1.5} />
            <Text variant="caption" color={colors.textMuted}>Conectar YouTube</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ marginTop: 14, gap: 10 }}>
        <ChipRow options={EXPLORE_SECTIONS} selectedId={section} onSelect={setSection} />
        <ChipRow options={KINDS} selectedId={kind} onSelect={setKind} />
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: space.xl }}>
        {loading && filtered.length === 0 ? <Loader label="Carregando descobertas…" /> : null}

        {feature ? (
          <View style={{ gap: 12 }}>
            <SectionHeader
              title="Curadoria editorial"
              subtitle={
                source === 'youtube'
                  ? 'Seleção oficial do YouTube, sem feed infinito.'
                  : source === 'youtube_public'
                    ? 'Vídeos reais do YouTube via feeds públicos.'
                    : 'Uma escolha por vez, sem feed infinito.'
              }
            />
            <VideoPoster
              video={feature}
              height={190}
              progress={
                progress[feature.id] && progress[feature.id]!.durationSeconds > 0
                  ? progress[feature.id]!.positionSeconds / progress[feature.id]!.durationSeconds
                  : undefined
              }
              saved={savedVideos.some((entry) => entry.videoId === feature.id)}
              onToggleSave={() => toggleSaved(feature.id)}
              onPress={() => router.push({ pathname: '/player/[id]', params: { id: feature.id } })}
            />
          </View>
        ) : null}

        <View>
          <SectionHeader
            title={EXPLORE_SECTIONS.find((s) => s.id === section)?.label ?? 'Descobertas'}
            subtitle={`${filtered.length} ${filtered.length === 1 ? 'conteúdo' : 'conteúdos'} com seus filtros`}
          />
          <View style={{ marginTop: 6 }}>
            {rest.map((video, index) => (
              <VideoRow
                key={video.id}
                video={video}
                index={index + 1}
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

          {canLoadMore ? (
            <Button
              label={loadingMore ? 'Carregando…' : 'Carregar mais'}
              variant="secondary"
              size="sm"
              disabled={loadingMore}
              onPress={handleLoadMore}
              style={{ marginTop: 12 }}
            />
          ) : null}

          {!loading && filtered.length === 0 ? (
            <View style={{ paddingVertical: 32, gap: 8 }}>
              <Text variant="bodyStrong">Nenhum conteúdo com esses filtros.</Text>
              <Text variant="small" color={colors.textMuted}>
                Tente remover uma categoria oculta ou limpar a busca.
              </Text>
            </View>
          ) : null}
        </View>

        {quotaExceeded ? (
          <Notice
            tone="attention"
            title="Cota diária do YouTube esgotada"
            body="A cota da YouTube Data API foi atingida hoje. O restante do MIND continua disponível normalmente."
          />
        ) : null}

        {!quotaExceeded && setupRequired && source !== 'youtube' && source !== 'youtube_public' && source !== 'catalog' ? (
          <Notice
            title={source === 'offline' ? 'API do MIND não configurada' : 'YouTube não conectado no servidor'}
            body={`${setupRequired.hint} Variável: ${setupRequired.envVar}.`}
          />
        ) : null}

        {!quotaExceeded && error ? (
          <Notice
            title="A busca real falhou"
            body={`${error}${usingDemo ? ' Exibindo catálogo de demonstração.' : ''}`}
          />
        ) : null}

        {usingDemo ? (
          <Text variant="caption" color={colors.textMuted}>
            Mostrando catálogo local de demonstração, claramente identificado. Nenhum resultado é apresentado como se fosse do YouTube.
          </Text>
        ) : null}
      </View>

      <Sheet visible={panel} onClose={() => setPanel(false)} title="Preferências de conteúdo">
        <View style={{ gap: space.xl }}>
          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>CATEGORIAS FAVORITAS</Text>
            <View style={styles.wrap}>
              {CATEGORIES.map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  selected={preferences.favoriteCategoryIds.includes(item.id)}
                  onPress={() => toggleFavoriteCategory(item.id)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>OCULTAR CATEGORIAS</Text>
            <View style={styles.wrap}>
              {CATEGORIES.map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  selected={preferences.hiddenCategoryIds.includes(item.id)}
                  onPress={() => toggleHiddenCategory(item.id)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>CANAIS</Text>
            {CHANNELS.map((channel) => (
              <View key={channel.id} style={styles.channelRow}>
                <View style={{ flex: 1 }}>
                  <Text variant="small">{channel.name}</Text>
                </View>
                <Pressable
                  onPress={() => toggleTrustedChannel(channel.id)}
                  accessibilityRole="button"
                  style={[styles.miniToggle, preferences.trustedChannelIds.includes(channel.id) && styles.miniToggleOn]}
                >
                  <Text variant="caption" color={preferences.trustedChannelIds.includes(channel.id) ? colors.black : colors.textMuted}>
                    Priorizar
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => toggleHiddenChannel(channel.id)}
                  accessibilityRole="button"
                  style={[styles.miniToggle, preferences.hiddenChannelIds.includes(channel.id) && styles.miniToggleOn]}
                >
                  <Text variant="caption" color={preferences.hiddenChannelIds.includes(channel.id) ? colors.black : colors.textMuted}>
                    Ocultar
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>PALAVRAS-CHAVE BLOQUEADAS</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <Field
                value={keyword}
                onChangeText={setKeyword}
                placeholder="Ex.: teoria da conspiração"
                containerStyle={{ flex: 1 }}
                onSubmitEditing={addKeyword}
                returnKeyType="done"
              />
              <Button label="Adicionar" size="sm" variant="secondary" onPress={addKeyword} style={{ height: 46 }} />
            </View>
            <View style={styles.wrap}>
              {preferences.blockedKeywords.map((word) => (
                <Pressable
                  key={word}
                  onPress={() => setBlockedKeywords(preferences.blockedKeywords.filter((item) => item !== word))}
                  style={styles.keyword}
                >
                  <Text variant="caption">{word}</Text>
                  <X size={11} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>DURAÇÃO</Text>
            <View style={styles.wrap}>
              {DURATIONS.map((item) => (
                <Chip key={item.id} label={item.label} selected={duration === item.id} onPress={() => setDuration(item.id)} />
              ))}
            </View>
          </View>

          <View>
            <SwitchRow
              title="Priorizar conteúdo educativo"
              description="Aumenta o peso de conhecimento e reduz entretenimento."
              value={preferences.prioritizeEducational}
              onValueChange={(value) => setPreferences({ prioritizeEducational: value })}
            />
            <SwitchRow
              title="Reduzir entretenimento"
              description="Menos conteúdo casual no mix."
              value={preferences.reduceEntertainment}
              onValueChange={(value) => setPreferences({ reduceEntertainment: value })}
            />
            <SwitchRow
              title="Ocultar Shorts"
              description="Sem vídeos curtos em loop."
              value={preferences.hideShorts}
              onValueChange={(value) => setPreferences({ hideShorts: value })}
            />
            <SwitchRow
              title="Ocultar conteúdo infantil"
              description="Remove conteúdos marcados como infantis."
              value={preferences.hideKids}
              onValueChange={(value) => setPreferences({ hideKids: value })}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>NÃO QUERO MAIS ESSE TIPO DE CONTEÚDO</Text>
            <Button
              label={section === 'recommended' ? 'Escolha uma categoria acima' : `Ocultar ${categoryLabel(section)}`}
              variant="secondary"
              disabled={section === 'recommended'}
              icon={<Plus size={14} color={colors.text} />}
              onPress={() => {
                if (section !== 'recommended' && !preferences.hiddenCategoryIds.includes(section)) {
                  toggleHiddenCategory(section);
                }
              }}
            />
          </View>

          <Button label="Fechar" fullWidth onPress={() => setPanel(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quietLinks: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quietLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    paddingVertical: 8,
  },
  miniToggle: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  miniToggleOn: { backgroundColor: colors.text, borderColor: colors.text },
  keyword: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
