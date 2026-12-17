import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, Search, SlidersHorizontal, X } from 'lucide-react-native';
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
import { Button } from '@/components/ui/Button';
import { CATEGORIES, CHANNELS, VIDEOS, categoryLabel } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useVideoSearch } from '@/features/content/useVideoSearch';
import { categorySearchTerm } from '@/data/content/categoryQueries';
import { recommend } from '@mind/core';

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

const DURATIONS = [
  { id: 'any', label: 'Qualquer duração' },
  { id: 'short', label: 'Até 10 min' },
  { id: 'medium', label: '10–30 min' },
  { id: 'long', label: 'Mais de 30 min' },
];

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

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [kind, setKind] = useState('all');
  const [duration, setDuration] = useState('any');
  const [panel, setPanel] = useState(false);
  const [keyword, setKeyword] = useState('');

  const activeCategory = category !== 'all' ? category : (preferences.favoriteCategoryIds[0] ?? 'philosophy');
  const effectiveQuery = query.trim() || categorySearchTerm(activeCategory);

  const search = useVideoSearch({
    q: effectiveQuery,
    duration: duration === 'short' ? 'short' : duration === 'medium' ? 'medium' : duration === 'long' ? 'long' : 'any',
    limit: 12,
  });

  const demoCategoryItems = useMemo(
    () =>
      VIDEOS.filter((video) => {
        if (activeCategory !== 'all' && !video.categoryIds.includes(activeCategory)) return false;
        if (duration === 'short' && video.durationSeconds > 600) return false;
        if (duration === 'medium' && (video.durationSeconds < 600 || video.durationSeconds > 1800)) return false;
        if (duration === 'long' && video.durationSeconds < 1800) return false;
        return true;
      }),
    [activeCategory, duration],
  );

  const curated = useMemo(() => {
    const source = search.usingDemo ? demoCategoryItems : search.items;
    const ranked = recommend(
      source,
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
      16,
    );
    return ranked.map((item) => item.video);
  }, [search.usingDemo, search.items, demoCategoryItems, preferences, progress, savedVideos]);

  const filtered = useMemo(
    () => curated.filter((video) => kind === 'all' || video.kind === kind),
    [curated, kind],
  );

  const feature = filtered[0];
  const rest = filtered.slice(1);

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
      </View>

      <View style={{ marginTop: 14, gap: 10 }}>
        <ChipRow options={CATEGORIES} selectedId={category} onSelect={setCategory} showAll />
        <ChipRow options={KINDS} selectedId={kind} onSelect={setKind} />
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: space.xl }}>
        {feature ? (
          <View style={{ gap: 12 }}>
            <SectionHeader title="Curadoria editorial" subtitle="Uma escolha por vez, sem feed infinito." />
            <VideoPoster
              video={feature}
              height={190}
              saved={savedVideos.some((entry) => entry.videoId === feature.id)}
              onToggleSave={() => toggleSaved(feature.id)}
              onPress={() => router.push({ pathname: '/player/[id]', params: { id: feature.id } })}
            />
          </View>
        ) : null}

        <View>
          <SectionHeader title="Descobertas" subtitle={`${filtered.length} ${filtered.length === 1 ? 'conteúdo' : 'conteúdos'} com seus filtros`} />
          <View style={{ marginTop: 6 }}>
            {rest.map((video, index) => (
              <VideoRow
                key={video.id}
                video={video}
                index={index + 1}
                saved={savedVideos.some((entry) => entry.videoId === video.id)}
                onToggleSave={() => toggleSaved(video.id)}
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
              />
            ))}
          </View>
          {filtered.length === 0 ? (
            <View style={{ paddingVertical: 32, gap: 8 }}>
              <Text variant="bodyStrong">Nenhum conteúdo com esses filtros.</Text>
              <Text variant="small" color={colors.textMuted}>
                Tente remover uma categoria oculta ou limpar a busca.
              </Text>
            </View>
          ) : null}
        </View>

        {search.setupRequired && search.source !== 'youtube_public' && search.source !== 'youtube' ? (
          <Notice
            title="YouTube não conectado"
            body={`${search.setupRequired.hint} Variável: ${search.setupRequired.envVar}.`}
          />
        ) : null}

        {search.source === 'youtube_public' ? (
          <Text variant="caption" color={colors.textMuted}>
            Vídeos reais do YouTube dos canais acompanhados (feeds públicos). A busca completa no YouTube precisa de YOUTUBE_API_KEY no servidor.
          </Text>
        ) : null}

        {search.error ? (
          <Notice
            title="A busca real falhou"
            body={`${search.error}${search.usingDemo ? ' Exibindo catálogo de demonstração.' : ''}`}
          />
        ) : null}

        {search.usingDemo ? (
          <Text variant="caption" color={colors.textMuted}>
            Mostrando catálogo de demonstração, claramente identificado. Nenhum resultado é inventado como se fosse do YouTube.
          </Text>
        ) : null}

        {search.usingDemo ? (
          <View style={{ paddingBottom: 20 }}>
            <Text variant="caption" color={colors.textMuted}>
              Canais de demonstração: {CHANNELS.map((channel) => channel.name).join(' · ')}
            </Text>
          </View>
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
              label={category === 'all' ? 'Escolha uma categoria acima' : `Ocultar ${categoryLabel(category)}`}
              variant="secondary"
              disabled={category === 'all'}
              icon={<Plus size={14} color={colors.text} />}
              onPress={() => {
                if (category !== 'all' && !preferences.hiddenCategoryIds.includes(category)) {
                  toggleHiddenCategory(category);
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
