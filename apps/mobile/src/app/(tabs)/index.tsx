import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Link2, Play, Search, SlidersHorizontal, Tv } from 'lucide-react-native';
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
import { Thumbnail } from '@/components/content/Thumbnail';
import { VideoRow } from '@/components/content/VideoCards';
import { VIDEO_BY_ID, categoryLabel } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useHomeDiscoveries } from '@/features/content/useHomeDiscoveries';
import { useContentStore } from '@/state/content';
import { useVideosStore } from '@/state/videos';
import { formatDuration } from '@/lib/format';

const DISCOVERY_SECTIONS = [
  { id: 'recommended', label: 'Recomendados' },
  { id: 'philosophy', label: 'Filosofia' },
  { id: 'science', label: 'Ciência' },
  { id: 'psychology', label: 'Psicologia' },
  { id: 'history', label: 'História' },
  { id: 'technology', label: 'Tecnologia' },
  { id: 'documentary', label: 'Documentários' },
  { id: 'education', label: 'Aprendizado' },
];

export default function HomeScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const coins = useEconomyStore((state) => state.economy.coins);
  const ensureMissions = useEconomyStore((state) => state.ensureMissions);
  const progress = useLibraryStore((state) => state.progress);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const recentVideos = useVideosStore((state) => state.videos);
  const contentVideos = useContentStore((state) => state.videos);
  const [chip, setChip] = useState('recommended');

  const discoveries = useHomeDiscoveries(6, chip === 'recommended' ? undefined : chip);

  useEffect(() => {
    ensureMissions();
  }, [ensureMissions]);

  const continueWatching = useMemo(
    () =>
      Object.values(progress)
        .filter((entry) => !entry.completed && entry.positionSeconds > 5)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .flatMap((entry) => {
          const video = recentVideos[entry.videoId] ?? contentVideos[entry.videoId] ?? VIDEO_BY_ID[entry.videoId];
          return video ? [{ entry, video }] : [];
        })
        .slice(0, 3),
    [progress, recentVideos, contentVideos],
  );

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

      <View style={{ marginTop: 14 }}>
        <ChipRow
          options={DISCOVERY_SECTIONS}
          selectedId={chip}
          onSelect={setChip}
        />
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
                    <Thumbnail video={video} height={62} quiet />
                    {video.durationSeconds > 0 ? (
                      <View style={styles.durationPill}>
                        <Text style={{ fontFamily: fonts.medium, fontSize: 9 }}>{formatDuration(video.durationSeconds)}</Text>
                      </View>
                    ) : null}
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
                      {video.channelName}
                      {video.categoryIds[0] ? ` · ${categoryLabel(video.categoryIds[0])}` : ''}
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
              ? ' · canais do YouTube via feeds oficiais'
              : discoveries.source === 'catalog'
                ? ' · catálogo sincronizado'
                : ' · conteúdo de demonstração'}
        </Text>

        {discoveries.quotaExceeded ? (
          <View style={{ marginTop: 10 }}>
            <Notice
              tone="attention"
              title="Cota diária do YouTube esgotada"
              body="A busca na YouTube Data API volta após a renovação diária. Seus vídeos salvos e notas continuam disponíveis."
            />
          </View>
        ) : null}

        {!discoveries.quotaExceeded &&
        discoveries.setupRequired &&
        discoveries.source !== 'youtube' &&
        discoveries.source !== 'youtube_public' &&
        discoveries.source !== 'catalog' ? (
          <View style={{ marginTop: 10 }}>
            <Notice
              title={discoveries.source === 'offline' ? 'API do MIND não configurada' : 'YouTube não conectado no servidor'}
              body={`${discoveries.setupRequired.hint} Variável: ${discoveries.setupRequired.envVar}.`}
            />
          </View>
        ) : null}

        {!discoveries.quotaExceeded && discoveries.error ? (
          <View style={{ marginTop: 10 }}>
            <Notice
              title="Não foi possível buscar agora"
              body={`${discoveries.error}${discoveries.source === 'demo' ? ' Exibindo catálogo de demonstração.' : ''}`}
            />
          </View>
        ) : null}

        {discoveries.loading && discoveries.items.length === 0 ? <Loader label="Carregando descobertas…" /> : null}

        <View style={{ marginTop: 6 }}>
          {discoveries.items.map((video) => (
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

        {discoveries.hasMore ? (
          <Button
            label={discoveries.loadingMore ? 'Carregando…' : 'Carregar mais'}
            variant="secondary"
            size="sm"
            disabled={discoveries.loadingMore}
            onPress={discoveries.loadMore}
            style={{ marginTop: 12 }}
          />
        ) : null}

        {!discoveries.loading && discoveries.items.length === 0 ? (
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
  hero: {
    alignItems: 'center',
    paddingHorizontal: layoutPadding,
    paddingTop: 40,
    paddingBottom: 34,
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
