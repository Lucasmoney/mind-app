import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Play, Search, SlidersHorizontal } from 'lucide-react-native';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { AppHeader } from '@/components/ui/AppHeader';
import { Text } from '@/components/ui/Text';
import { ChipRow } from '@/components/ui/Chip';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Loader } from '@/components/ui/Loader';
import { Notice } from '@/components/ui/Notice';
import { MindMark } from '@/components/ui/Logo';
import { Artwork } from '@/components/content/Artwork';
import { VideoRow } from '@/components/content/VideoCards';
import { HOME_CHIPS, VIDEO_BY_ID, categoryLabel } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useHomeDiscoveries } from '@/features/content/useHomeDiscoveries';
import { useContentStore } from '@/state/content';
import { formatDuration } from '@/lib/format';

export default function HomeScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const coins = useEconomyStore((state) => state.economy.coins);
  const ensureMissions = useEconomyStore((state) => state.ensureMissions);
  const progress = useLibraryStore((state) => state.progress);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const contentVideos = useContentStore((state) => state.videos);
  const discoveries = useHomeDiscoveries(6);
  const [chip, setChip] = useState('all');

  useEffect(() => {
    ensureMissions();
  }, [ensureMissions]);

  const continueWatching = useMemo(
    () =>
      Object.values(progress)
        .filter((entry) => !entry.completed && entry.positionSeconds > 5)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .flatMap((entry) => {
          const video = contentVideos[entry.videoId] ?? VIDEO_BY_ID[entry.videoId];
          return video ? [{ entry, video }] : [];
        })
        .slice(0, 3),
    [progress, contentVideos],
  );

  const filtered = useMemo(() => {
    if (chip === 'all') return discoveries.items;
    if (chip === 'knowledge') {
      return discoveries.items.filter((video) => !['entertainment', 'gameplay', 'music'].includes(video.kind));
    }
    return discoveries.items.filter((video) => video.categoryIds.includes(chip));
  }, [discoveries.items, chip]);

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={{ paddingHorizontal: layoutPadding }}>
        <AppHeader
          brand
          coins={coins}
          displayName={displayName}
          onProfile={() => router.push('/profile')}
        />

        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Pesquisar vídeos, assuntos"
          onPress={() => router.push('/search')}
          style={({ pressed }) => [styles.search, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Search size={16} color={colors.textMuted} strokeWidth={1.5} />
          <Text variant="small" color={colors.textMuted} style={{ flex: 1 }}>
            Pesquisar vídeos, assuntos...
          </Text>
          <SlidersHorizontal size={15} color={colors.textMuted} strokeWidth={1.5} />
        </Pressable>
      </View>

      <View style={{ marginTop: 14 }}>
        <ChipRow options={HOME_CHIPS.slice(1)} selectedId={chip} onSelect={setChip} showAll />
      </View>

      <View style={styles.hero}>
        <MindMark size={50} />
        <View style={{ gap: 6, alignItems: 'center', marginTop: 18 }}>
          <Text variant="heading" align="center">
            Bem-vindo de volta{displayName !== 'Visitante' ? `, ${displayName}` : ''}.
          </Text>
          <Text variant="small" color={colors.textMuted} align="center">
            Continue sua jornada pelo conhecimento.
          </Text>
        </View>
        <Button
          label="Explorar vídeos"
          size="sm"
          icon={<Play size={13} color={colors.black} fill={colors.black} />}
          onPress={() => router.push('/(tabs)/explore')}
          style={{ marginTop: 18 }}
        />
      </View>

      {continueWatching.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Continue assistindo" actionLabel="Ver tudo" onAction={() => router.push('/(tabs)/library')} />
          <View style={{ marginTop: 8 }}>
            {continueWatching.map(({ entry, video }) => (
              <Pressable
                key={video.id}
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
                style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
              >
                <View style={styles.continueRow}>
                  <View style={styles.continueThumb}>
                    <Artwork seed={`${video.id}:${video.categoryIds[0]}`} height={62} quiet />
                    <View style={styles.durationPill}>
                      <Text style={{ fontFamily: fonts.medium, fontSize: 9 }}>{formatDuration(video.durationSeconds)}</Text>
                    </View>
                    <View style={styles.continueTrack}>
                      <View
                        style={[
                          styles.continueFill,
                          { width: `${Math.min(100, (entry.positionSeconds / entry.durationSeconds) * 100)}%` },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text numberOfLines={2} style={{ fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 }}>
                      {video.title}
                    </Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {video.channelName} · {categoryLabel(video.categoryIds[0] ?? '')}
                    </Text>
                    <ProgressBar
                      progress={entry.positionSeconds / entry.durationSeconds}
                      height={2}
                      trackColor={colors.line}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Descobertas selecionadas"
          actionLabel="Ver tudo"
          onAction={() => router.push('/(tabs)/explore')}
        />
        <Text variant="caption" color={colors.textMuted} style={{ marginTop: 4 }}>
          Poucas escolhas, nenhum feed infinito
          {discoveries.source === 'youtube'
            ? ' · resultados oficiais do YouTube'
            : discoveries.source === 'youtube_public'
              ? ' · vídeos reais do YouTube (canais acompanhados)'
              : ' · conteúdo de demonstração'}
        </Text>
        {discoveries.source === 'youtube_public' && discoveries.setupRequired ? (
          <Text variant="caption" color={colors.textMuted} style={{ marginTop: 4 }}>
            Feeds públicos dos canais acompanhados. Busca completa no YouTube: configure {discoveries.setupRequired.envVar} no servidor.
          </Text>
        ) : null}
        {discoveries.setupRequired && discoveries.source !== 'youtube_public' && discoveries.source !== 'youtube' ? (
          <View style={{ marginTop: 10 }}>
            <Notice
              title="YouTube não conectado"
              body={`${discoveries.setupRequired.hint} Variável: ${discoveries.setupRequired.envVar}.`}
            />
          </View>
        ) : null}
        {discoveries.error ? (
          <View style={{ marginTop: 10 }}>
            <Notice
              title="Não foi possível buscar agora"
              body={`${discoveries.error}${discoveries.source === 'demo' ? ' Exibindo demonstração.' : ''}`}
            />
          </View>
        ) : null}
        {discoveries.loading && filtered.length === 0 ? <Loader label="Buscando conteúdos…" /> : null}
        <View style={{ marginTop: 6 }}>
          {filtered.map((video) => (
            <VideoRow
              key={video.id}
              video={video}
              saved={savedVideos.some((entry) => entry.videoId === video.id)}
              onToggleSave={() => toggleSaved(video.id)}
              onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
            />
          ))}
        </View>
        {filtered.length === 0 ? (
          <Text variant="small" color={colors.textMuted} style={{ marginTop: 16 }}>
            Nada nesta categoria com os filtros atuais. Ajuste suas preferências em Perfil → Configurações.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const layoutPadding = 20;

const styles = StyleSheet.create({
  search: {
    height: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: layoutPadding,
    paddingTop: 46,
    paddingBottom: 40,
  },
  section: {
    paddingHorizontal: layoutPadding,
    marginTop: space.xxl,
  },
  continueRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  continueThumb: {
    width: 118,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  durationPill: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  continueTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  continueFill: { height: 2, backgroundColor: colors.text },
});
