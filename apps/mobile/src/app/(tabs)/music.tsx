import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ExternalLink,
  Heart,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react-native';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { AppHeader } from '@/components/ui/AppHeader';
import { Text } from '@/components/ui/Text';
import { Field } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Notice } from '@/components/ui/Notice';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Artwork } from '@/components/content/Artwork';
import { MUSIC_DISCLOSURE, MUSIC_TRACKS, TRACK_BY_ID } from '@/data/demo/music';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useMusicStore } from '@/state/music';
import { useUiStore } from '@/state/ui';
import { useMusicPlayer } from '@/components/music/MusicProvider';
import { formatDuration } from '@/lib/format';

function MusicSeek({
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
      accessibilityLabel="Progresso da música"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={(event) => {
        if (width <= 0 || duration <= 0) return;
        const ratio = Math.max(0, Math.min(1, event.nativeEvent.locationX / width));
        onSeek(ratio * duration);
      }}
      style={{ height: 18, justifyContent: 'center' }}
    >
      <View style={{ height: 2, backgroundColor: colors.line, borderRadius: 2 }}>
        <View style={{ height: 2, width: `${progress * 100}%`, backgroundColor: colors.text, borderRadius: 2 }} />
      </View>
    </Pressable>
  );
}

export default function MusicScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const coins = useEconomyStore((state) => state.economy.coins);
  const favorites = useMusicStore((state) => state.favorites);
  const playlists = useMusicStore((state) => state.playlists);
  const references = useMusicStore((state) => state.references);
  const addReference = useMusicStore((state) => state.addReference);
  const removeReference = useMusicStore((state) => state.removeReference);
  const showToast = useUiStore((state) => state.showToast);
  const queue = useMusicStore((state) => state.queue);
  const setQueue = useMusicStore((state) => state.setQueue);
  const playTrack = useMusicStore((state) => state.playTrack);
  const toggleFavorite = useMusicStore((state) => state.toggleFavorite);
  const createPlaylist = useMusicStore((state) => state.createPlaylist);
  const addTrackToPlaylist = useMusicStore((state) => state.addTrackToPlaylist);
  const player = useMusicPlayer();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [referenceTitle, setReferenceTitle] = useState('');
  const [playlistSheet, setPlaylistSheet] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [trackToAdd, setTrackToAdd] = useState<string | undefined>(undefined);

  const filterIds = useMemo(() => {
    if (filter === 'all') return null;
    if (filter === 'favorites') return favorites;
    return playlists.find((playlist) => playlist.id === filter)?.trackIds ?? [];
  }, [filter, favorites, playlists]);

  const tracks = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return MUSIC_TRACKS.filter((track) => {
      if (filterIds && !filterIds.includes(track.id)) return false;
      if (!term) return true;
      return `${track.title} ${track.artist} ${track.album ?? ''}`.toLocaleLowerCase().includes(term);
    });
  }, [filterIds, query]);

  const visiblePlaylists = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return playlists.filter((playlist) => !term || playlist.name.toLocaleLowerCase().includes(term));
  }, [playlists, query]);

  const startPlaylist = (ids: string[]) => {
    if (ids.length === 0) return;
    setQueue(ids, 0);
    playTrack(ids[0]!);
  };

  const currentIndex = queue.indexOf(player.track?.id ?? '');

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <AppHeader title="Música" coins={coins} displayName={displayName} onProfile={() => router.push('/profile')} />
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisar músicas, playlists..."
          left={<Search size={16} color={colors.textMuted} strokeWidth={1.5} />}
          right={<ListMusic size={16} color={colors.textMuted} strokeWidth={1.5} />}
        />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginTop: 14 }}>
        <Chip label="Tudo" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {playlists.map((playlist) => (
          <Chip
            key={playlist.id}
            label={playlist.name}
            selected={filter === playlist.id}
            onPress={() => setFilter(playlist.id)}
          />
        ))}
        <Chip label="Favoritas" selected={filter === 'favorites'} onPress={() => setFilter('favorites')} />
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl }}>
        <SectionHeader
          title="Curadoria"
          subtitle="Poucas faixas, feitas para não competir com você."
          actionLabel="Nova playlist"
          onAction={() => {
            setTrackToAdd(undefined);
            setPlaylistSheet(true);
          }}
        />
        <View style={{ marginTop: 10, gap: 2 }}>
          {visiblePlaylists.map((playlist) => {
            const total = playlist.trackIds.reduce(
              (sum, id) => sum + (TRACK_BY_ID[id]?.durationSeconds ?? 0),
              0,
            );
            return (
              <Pressable
                key={playlist.id}
                onPress={() => startPlaylist(playlist.trackIds)}
                accessibilityRole="button"
                accessibilityLabel={`Tocar playlist ${playlist.name}`}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 9,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Artwork seed={`playlist:${playlist.id}`} height={46} quiet style={{ width: 46, borderRadius: radius.sm }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="small" style={{ fontFamily: fonts.medium }}>{playlist.name}</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {playlist.trackIds.length} faixas · {formatDuration(total)}
                  </Text>
                </View>
                <Play size={15} color={colors.textSecondary} strokeWidth={1.5} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl }}>
        <SectionHeader title={filter === 'favorites' ? 'Favoritas' : 'Faixas'} subtitle={`${tracks.length} disponíveis`} />
        <View style={{ marginTop: 8 }}>
          {tracks.map((track) => {
            const isCurrent = player.track?.id === track.id;
            const favorite = favorites.includes(track.id);
            return (
              <View
                key={track.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}
              >
                <Pressable onPress={() => playTrack(track.id)} accessibilityRole="button" accessibilityLabel={`Tocar ${track.title}`}>
                  <Artwork seed={track.artworkSeed} height={42} quiet style={{ width: 42, borderRadius: radius.sm }} />
                </Pressable>
                <Pressable style={{ flex: 1, gap: 2 }} onPress={() => playTrack(track.id)}>
                  <Text variant="small" color={isCurrent ? colors.text : colors.textSecondary} style={{ fontFamily: isCurrent ? fonts.medium : fonts.regular }}>
                    {track.title}
                  </Text>
                  <Text variant="caption" color={colors.textMuted}>{track.artist} · {formatDuration(track.durationSeconds)}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setTrackToAdd(track.id);
                    setPlaylistSheet(true);
                  }}
                  hitSlop={10}
                  accessibilityLabel={`Adicionar ${track.title} a uma playlist`}
                >
                  <Plus size={16} color={colors.textMuted} strokeWidth={1.5} />
                </Pressable>
                <Pressable onPress={() => toggleFavorite(track.id)} hitSlop={10} accessibilityLabel={favorite ? 'Remover das favoritas' : 'Favoritar'}>
                  <Heart size={16} color={favorite ? colors.text : colors.textMuted} fill={favorite ? colors.text : 'none'} strokeWidth={1.5} />
                </Pressable>
                <Pressable onPress={() => playTrack(track.id)} hitSlop={10} accessibilityLabel="Tocar">
                  {isCurrent && player.playing ? (
                    <Pause size={16} color={colors.text} strokeWidth={1.5} />
                  ) : (
                    <Play size={16} color={colors.textMuted} strokeWidth={1.5} />
                  )}
                </Pressable>
              </View>
            );
          })}
          {tracks.length === 0 ? (
            <Text variant="small" color={colors.textMuted} style={{ marginTop: 12 }}>
              Nada nesta seleção. Escolha outra playlist ou limpe a busca.
            </Text>
          ) : null}
        </View>
      </View>

      {player.track ? (
        <View style={{ marginHorizontal: 20, marginTop: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: 16, gap: 12, backgroundColor: colors.surface }}>
          <Text variant="micro" color={colors.textMuted}>TOCANDO AGORA</Text>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Artwork seed={player.track.artworkSeed} height={54} quiet style={{ width: 54, borderRadius: radius.sm }} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{player.track.title}</Text>
              <Text variant="caption" color={colors.textMuted}>{player.track.artist}</Text>
            </View>
            <Text variant="caption" color={colors.textMuted}>
              {formatDuration(player.position)} / {formatDuration(player.duration)}
            </Text>
          </View>
          <MusicSeek position={player.position} duration={player.duration} onSeek={player.seek} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={player.toggleShuffle} accessibilityLabel="Aleatório" hitSlop={8}>
              <Shuffle size={16} color={player.shuffle ? colors.text : colors.textMuted} strokeWidth={1.5} />
            </Pressable>
            <Pressable onPress={player.previous} accessibilityLabel="Anterior" hitSlop={8}>
              <SkipBack size={19} color={colors.textSecondary} strokeWidth={1.5} />
            </Pressable>
            <Pressable
              onPress={player.toggle}
              accessibilityLabel={player.playing ? 'Pausar' : 'Tocar'}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' }}
            >
              {player.playing ? (
                <Pause size={18} color={colors.black} fill={colors.black} />
              ) : (
                <Play size={18} color={colors.black} fill={colors.black} style={{ marginLeft: 2 }} />
              )}
            </Pressable>
            <Pressable onPress={player.next} accessibilityLabel="Próxima" hitSlop={8}>
              <SkipForward size={19} color={colors.textSecondary} strokeWidth={1.5} />
            </Pressable>
            <Pressable onPress={player.cycleRepeat} accessibilityLabel="Repetir" hitSlop={8}>
              {player.repeat === 'one' ? (
                <Repeat1 size={16} color={colors.text} strokeWidth={1.5} />
              ) : (
                <Repeat size={16} color={player.repeat === 'all' ? colors.text : colors.textMuted} strokeWidth={1.5} />
              )}
            </Pressable>
          </View>
          {currentIndex >= 0 ? (
            <Text variant="caption" color={colors.textMuted} align="center">
              Faixa {currentIndex + 1} de {queue.length}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Sheet
        visible={playlistSheet}
        onClose={() => setPlaylistSheet(false)}
        title={trackToAdd ? 'Adicionar à playlist' : 'Playlists'}
      >
        <View style={{ gap: 12, paddingBottom: 12 }}>
          <Field
            value={playlistName}
            onChangeText={setPlaylistName}
            placeholder="Nome da nova playlist"
            maxLength={50}
          />
          <Button
            label="Criar playlist"
            size="sm"
            disabled={!playlistName.trim()}
            onPress={() => {
              const playlist = createPlaylist(playlistName);
              if (trackToAdd) addTrackToPlaylist(playlist.id, trackToAdd);
              setPlaylistName('');
              showToast('Playlist criada.');
              setPlaylistSheet(false);
            }}
          />
          <Text variant="micro" color={colors.textMuted}>SUAS PLAYLISTS</Text>
          {playlists.map((playlist) => (
            <Pressable
              key={playlist.id}
              onPress={() => {
                if (!trackToAdd) return;
                addTrackToPlaylist(playlist.id, trackToAdd);
                showToast('Faixa adicionada.');
                setPlaylistSheet(false);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="small">{playlist.name}</Text>
                <Text variant="caption" color={colors.textMuted}>{playlist.trackIds.length} faixas</Text>
              </View>
              {trackToAdd ? <Plus size={14} color={colors.textSecondary} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl, gap: 12 }}>
        <SectionHeader
          title="Fora do MIND"
          subtitle="O YouTube Music não oferece API pública de reprodução. Aqui você abre links oficiais e guarda referências."
        />
        <Button
          label="Abrir YouTube Music"
          variant="secondary"
          size="sm"
          icon={<ExternalLink size={13} color={colors.text} strokeWidth={1.5} />}
          onPress={() => void Linking.openURL('https://music.youtube.com').catch(() => undefined)}
        />
        <Field
          value={referenceUrl}
          onChangeText={setReferenceUrl}
          placeholder="Cole um link do YouTube Music / YouTube"
          autoCapitalize="none"
          keyboardType="url"
        />
        <Field
          value={referenceTitle}
          onChangeText={setReferenceTitle}
          placeholder="Título (opcional)"
          maxLength={80}
        />
        <Button
          label="Salvar referência"
          size="sm"
          onPress={() => {
            const ok = addReference({ url: referenceUrl, title: referenceTitle });
            if (!ok) {
              showToast('Link inválido. Use um link do YouTube ou YouTube Music.', 'error');
              return;
            }
            setReferenceUrl('');
            setReferenceTitle('');
            showToast('Referência salva na sua biblioteca musical.');
          }}
          disabled={!referenceUrl.trim()}
        />
        {references.length > 0 ? (
          <View style={{ gap: 2 }}>
            {references.map((reference) => (
              <View
                key={reference.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line }}
              >
                <View style={{ flex: 1 }}>
                  <Text variant="small" numberOfLines={1}>{reference.title}</Text>
                  <Text variant="caption" color={colors.textMuted} numberOfLines={1}>{reference.url}</Text>
                </View>
                <Pressable onPress={() => void Linking.openURL(reference.url).catch(() => undefined)} hitSlop={8} accessibilityLabel="Abrir link">
                  <ExternalLink size={15} color={colors.textSecondary} strokeWidth={1.5} />
                </Pressable>
                <Pressable onPress={() => removeReference(reference.id)} hitSlop={8} accessibilityLabel="Remover referência">
                  <Trash2 size={15} color={colors.textMuted} strokeWidth={1.5} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <Text variant="caption" color={colors.textMuted}>
            Nenhuma referência salva. Cole um link para guardar uma música ou playlist.
          </Text>
        )}
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: space.xxl }}>
        <Notice
          title="Música de demonstração"
          body={MUSIC_DISCLOSURE}
          icon={<ListMusic size={15} color={colors.textMuted} strokeWidth={1.5} />}
        />
      </View>
    </Screen>
  );
}
