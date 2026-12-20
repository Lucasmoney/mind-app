import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight, ExternalLink, Link2, ListVideo, RefreshCw, Shield } from 'lucide-react-native';
import { colors, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { Avatar } from '@/components/ui/Avatar';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState } from '@/components/ui/EmptyState';
import { isApiConfigured } from '@/services/apiClient';
import {
  isQuotaExceededError,
  youtubeService,
  type YoutubeOAuthStatus,
  type YoutubePlaylist,
  type YoutubeSubscription,
} from '@/services/youtubeService';
import { useSessionStore } from '@/state/session';
import { useVideosStore } from '@/state/videos';
import { formatCompact } from '@/lib/format';

function dedupeSubscriptions(items: YoutubeSubscription[]): YoutubeSubscription[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.channelId)) return false;
    seen.add(item.channelId);
    return true;
  });
}

function dedupePlaylists(items: YoutubePlaylist[]): YoutubePlaylist[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export default function MyChannelsScreen() {
  const router = useRouter();
  const sessionStatus = useSessionStore((state) => state.status);
  const rememberChannel = useVideosStore((state) => state.rememberChannel);

  const [tab, setTab] = useState<'subscriptions' | 'playlists'>('subscriptions');
  const [status, setStatus] = useState<YoutubeOAuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [subscriptions, setSubscriptions] = useState<YoutubeSubscription[]>([]);
  const [subsNextToken, setSubsNextToken] = useState<string | null>(null);
  const [subsLoading, setSubsLoading] = useState(false);
  const [subsLoadingMore, setSubsLoadingMore] = useState(false);

  const [playlists, setPlaylists] = useState<YoutubePlaylist[]>([]);
  const [playlistsNextToken, setPlaylistsNextToken] = useState<string | null>(null);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const [playlistsLoadingMore, setPlaylistsLoadingMore] = useState(false);

  const [error, setError] = useState<string>();

  const loadSubscriptions = useCallback(
    async (pageToken?: string, append = false) => {
      if (append) setSubsLoadingMore(true);
      else setSubsLoading(true);
      setError(undefined);
      try {
        const res = await youtubeService.fetchYoutubeSubscriptions({
          limit: 25,
          ...(pageToken ? { pageToken } : {}),
        });
        res.items.forEach((sub) =>
          rememberChannel({
            id: sub.channelId,
            name: sub.title,
            ...(sub.description ? { description: sub.description } : {}),
            ...(sub.thumbnailUrl ? { avatarUrl: sub.thumbnailUrl } : {}),
            ...(sub.subscriberCount !== undefined ? { subscriberCount: sub.subscriberCount } : {}),
          }),
        );
        setSubscriptions((prev) => (append ? dedupeSubscriptions([...prev, ...res.items]) : res.items));
        setSubsNextToken(res.nextPageToken);
      } catch (caught) {
        setError(
          isQuotaExceededError(caught)
            ? 'Cota diária do YouTube esgotada. Tente novamente após a renovação.'
            : caught instanceof Error
              ? caught.message
              : 'Falha ao carregar inscrições.',
        );
      } finally {
        setSubsLoading(false);
        setSubsLoadingMore(false);
      }
    },
    [rememberChannel],
  );

  const loadPlaylists = useCallback(async (pageToken?: string, append = false) => {
    if (append) setPlaylistsLoadingMore(true);
    else setPlaylistsLoading(true);
    setError(undefined);
    try {
      const res = await youtubeService.fetchYoutubePlaylists({
        limit: 25,
        ...(pageToken ? { pageToken } : {}),
      });
      setPlaylists((prev) => (append ? dedupePlaylists([...prev, ...res.items]) : res.items));
      setPlaylistsNextToken(res.nextPageToken);
    } catch (caught) {
      setError(
        isQuotaExceededError(caught)
          ? 'Cota diária do YouTube esgotada. Tente novamente após a renovação.'
          : caught instanceof Error
            ? caught.message
            : 'Falha ao carregar playlists.',
      );
    } finally {
      setPlaylistsLoading(false);
      setPlaylistsLoadingMore(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    if (!isApiConfigured || sessionStatus !== 'signed_in') return;
    setLoadingStatus(true);
    setError(undefined);
    try {
      const nextStatus = await youtubeService.getYoutubeOAuthStatus();
      setStatus(nextStatus);
      if (nextStatus.connected) {
        await Promise.all([loadSubscriptions(), loadPlaylists()]);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível verificar sua conta do YouTube.');
    } finally {
      setLoadingStatus(false);
    }
  }, [sessionStatus, loadSubscriptions, loadPlaylists]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const connected = status?.connected ?? false;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>YouTube</Text>
          <Text variant="small">Meus canais</Text>
        </View>
        {connected ? (
          <IconButton
            accessibilityLabel="Atualizar canais e playlists"
            icon={<RefreshCw size={17} color={colors.textSecondary} strokeWidth={1.5} />}
            onPress={() => void refreshAll()}
          />
        ) : null}
        <IconButton
          accessibilityLabel="Configurar conexão YouTube"
          icon={<Link2 size={18} color={colors.textSecondary} strokeWidth={1.5} />}
          onPress={() => router.push('/youtube-connect')}
        />
      </View>

      <View style={{ marginTop: 16, gap: 6 }}>
        <Text variant="title">Meus canais</Text>
        <Text variant="small" color={colors.textMuted}>
          {connected && status?.email
            ? `Conectado como ${status.email}. Toque em um canal para explorar seus vídeos no MIND.`
            : 'Inscrições e playlists da sua conta do YouTube em modo somente leitura.'}
        </Text>
      </View>

      {!isApiConfigured ? (
        <View style={{ marginTop: 18 }}>
          <Notice
            title="API do MIND não configurada"
            body="Defina EXPO_PUBLIC_API_URL para acessar sua conta conectada do YouTube."
            icon={<Shield size={15} color={colors.textMuted} strokeWidth={1.5} />}
          />
        </View>
      ) : sessionStatus !== 'signed_in' ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <Notice
            title="Entre na sua conta MIND"
            body="Faça login para visualizar seus canais inscritos e playlists do YouTube."
            icon={<Shield size={15} color={colors.textMuted} strokeWidth={1.5} />}
          />
          <Button label="Entrar ou criar conta" onPress={() => router.push('/auth')} />
        </View>
      ) : loadingStatus && !status ? (
        <View style={{ marginTop: 24 }}>
          <Loader label="Carregando seus canais…" />
        </View>
      ) : !connected ? (
        <View style={{ marginTop: 18, gap: 14 }}>
          <Notice
            title={status?.configured === false ? 'OAuth do YouTube não configurado' : 'Conta do YouTube não conectada'}
            body={
              status?.configured === false
                ? `${status.setupRequired?.hint ?? 'Configure as credenciais OAuth no servidor.'} Variável: ${
                    status.setupRequired?.envVar ?? 'GOOGLE_OAUTH_CLIENT_ID'
                  }.`
                : 'Conecte sua conta do YouTube para listar suas inscrições e playlists aqui.'
            }
          />
          <Button
            label="Conectar minha conta do YouTube"
            icon={<Link2 size={15} color={colors.black} strokeWidth={1.8} />}
            onPress={() => router.push('/youtube-connect')}
          />
        </View>
      ) : (
        <View style={{ marginTop: 18, gap: 18 }}>
          <Segmented
            options={[
              { id: 'subscriptions', label: `Inscrições (${subscriptions.length})` },
              { id: 'playlists', label: `Playlists (${playlists.length})` },
            ]}
            value={tab}
            onChange={(value) => setTab(value as 'subscriptions' | 'playlists')}
          />

          {error ? <Notice title="Aviso" body={error} /> : null}

          {tab === 'subscriptions' ? (
            <View>
              {subsLoading && subscriptions.length === 0 ? <Loader label="Buscando inscrições…" /> : null}

              {!subsLoading && subscriptions.length === 0 ? (
                <EmptyState
                  title="Nenhuma inscrição retornada"
                  description="Sua conta não retornou inscrições públicas ou ainda está vazia."
                />
              ) : (
                subscriptions.map((channel) => (
                  <Pressable
                    key={channel.channelId}
                    onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.channelId } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir canal ${channel.title}`}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingVertical: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.line,
                      opacity: pressed ? 0.72 : 1,
                    })}
                  >
                    <Avatar
                      name={channel.title}
                      size={40}
                      {...(channel.thumbnailUrl ? { uri: channel.thumbnailUrl } : {})}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="small" numberOfLines={1}>{channel.title}</Text>
                      <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                        {channel.subscriberCount !== undefined
                          ? `${formatCompact(channel.subscriberCount)} inscritos`
                          : channel.description || 'Canal inscrito'}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={colors.textMuted} strokeWidth={1.5} />
                  </Pressable>
                ))
              )}

              {subsNextToken ? (
                <Button
                  label={subsLoadingMore ? 'Carregando…' : 'Carregar mais'}
                  variant="secondary"
                  size="sm"
                  disabled={subsLoadingMore}
                  onPress={() => void loadSubscriptions(subsNextToken, true)}
                  style={{ marginTop: 14 }}
                />
              ) : null}
            </View>
          ) : (
            <View>
              {playlistsLoading && playlists.length === 0 ? <Loader label="Buscando playlists…" /> : null}

              {!playlistsLoading && playlists.length === 0 ? (
                <EmptyState
                  title="Nenhuma playlist encontrada"
                  description="Suas playlists públicas ou privadas da conta conectada aparecem aqui."
                />
              ) : (
                playlists.map((playlist) => (
                  <Pressable
                    key={playlist.id}
                    onPress={() =>
                      void Linking.openURL(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlist.id)}`)
                    }
                    accessibilityRole="link"
                    accessibilityLabel={`Abrir playlist ${playlist.title} no YouTube`}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingVertical: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.line,
                      opacity: pressed ? 0.72 : 1,
                    })}
                  >
                    {playlist.thumbnailUrl ? (
                      <Image
                        source={{ uri: playlist.thumbnailUrl }}
                        style={{
                          width: 72,
                          height: 44,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surface,
                        }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={{
                          width: 72,
                          height: 44,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.line,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <ListVideo size={16} color={colors.textMuted} strokeWidth={1.5} />
                      </View>
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="small" numberOfLines={1}>{playlist.title}</Text>
                      <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                        {playlist.itemCount} {playlist.itemCount === 1 ? 'vídeo' : 'vídeos'}
                        {playlist.description ? ` · ${playlist.description}` : ''}
                      </Text>
                    </View>
                    <ExternalLink size={14} color={colors.textMuted} strokeWidth={1.5} />
                  </Pressable>
                ))
              )}

              {playlistsNextToken ? (
                <Button
                  label={playlistsLoadingMore ? 'Carregando…' : 'Carregar mais'}
                  variant="secondary"
                  size="sm"
                  disabled={playlistsLoadingMore}
                  onPress={() => void loadPlaylists(playlistsNextToken, true)}
                  style={{ marginTop: 14 }}
                />
              ) : null}
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}
