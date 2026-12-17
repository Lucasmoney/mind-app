import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, Search as SearchIcon, SlidersHorizontal } from 'lucide-react-native';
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
import { CATEGORIES, CHANNELS, VIDEOS, categoryLabel } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';

const TYPES = [
  { id: 'all', label: 'Tudo' },
  { id: 'videos', label: 'Vídeos' },
  { id: 'channels', label: 'Canais' },
  { id: 'topics', label: 'Temas' },
  { id: 'educational', label: 'Educativos' },
];

const SUGGESTIONS = ['Filosofia', 'Aprendizado', 'Astronomia', 'Entropia', 'Comunicação', 'Finanças', 'IA'];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [panel, setPanel] = useState(false);
  const [educationalOnly, setEducationalOnly] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const progress = useLibraryStore((state) => state.progress);

  const term = query.trim().toLocaleLowerCase();

  const videos = useMemo(() => {
    return VIDEOS.filter((video) => {
      if (educationalOnly && !['educational', 'documentary', 'analysis', 'tutorial', 'class', 'reflection'].includes(video.kind)) return false;
      if (hideWatched && progress[video.id]) return false;
      if (!term) return false;
      const haystack = `${video.title} ${video.channelName} ${video.description} ${video.categoryIds.map(categoryLabel).join(' ')}`.toLocaleLowerCase();
      return haystack.includes(term);
    });
  }, [term, educationalOnly, hideWatched, progress]);

  const channels = useMemo(() => {
    if (!term) return [];
    return CHANNELS.filter((channel) => `${channel.name} ${channel.handle ?? ''}`.toLocaleLowerCase().includes(term));
  }, [term]);

  const topics = useMemo(() => {
    if (!term) return [];
    return CATEGORIES.filter((category) => category.label.toLocaleLowerCase().includes(term));
  }, [term]);

  const showVideos = type === 'all' || type === 'videos' || type === 'educational';
  const showChannels = type === 'all' || type === 'channels';
  const showTopics = type === 'all' || type === 'topics';
  const hasQuery = term.length > 0;
  const nothing = hasQuery && videos.length === 0 && channels.length === 0 && topics.length === 0;

  return (
    <Screen keyboard contentStyle={{ paddingBottom: 24 }}>
      <View style={styles.topRow}>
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
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {TYPES.map((item) => (
          <Chip key={item.id} label={item.label} selected={type === item.id} onPress={() => setType(item.id)} />
        ))}
      </View>

      {!hasQuery ? (
        <View style={{ marginTop: 28, gap: 18 }}>
          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>SUGESTÕES</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map((suggestion) => (
                <Chip key={suggestion} label={suggestion} onPress={() => setQuery(suggestion)} />
              ))}
            </View>
          </View>
          <View style={{ gap: 10 }}>
            <Text variant="micro" color={colors.textMuted}>CANAIS</Text>
            {CHANNELS.slice(0, 4).map((channel) => (
              <Pressable
                key={channel.id}
                onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.id } })}
                style={styles.channelRow}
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
          {showVideos && videos.length > 0 ? (
            <View>
              <SectionHeader title="Vídeos" subtitle={`${videos.length} resultados`} />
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
            </View>
          ) : null}

          {showChannels && channels.length > 0 ? (
            <View style={{ gap: 4 }}>
              <SectionHeader title="Canais" />
              {channels.map((channel) => (
                <Pressable
                  key={channel.id}
                  onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.id } })}
                  style={styles.channelRow}
                >
                  <Avatar name={channel.name} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text variant="small">{channel.name}</Text>
                    <Text variant="caption" color={colors.textMuted}>{channel.description}</Text>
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
              <Text variant="bodyStrong">Nada encontrado para “{query.trim()}”.</Text>
              <Text variant="small" color={colors.textMuted}>
                Tente outro termo, uma categoria ou remova os filtros.
              </Text>
            </View>
          ) : null}
        </View>
      )}

      <Sheet visible={panel} onClose={() => setPanel(false)} title="Filtros de busca">
        <View style={{ gap: 10 }}>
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
          <Button label="Fechar" fullWidth onPress={() => setPanel(false)} style={{ marginTop: 8 }} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
});
