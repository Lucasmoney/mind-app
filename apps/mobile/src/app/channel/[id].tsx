import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { Button } from '@/components/ui/Button';
import { VideoRow } from '@/components/content/VideoCards';
import { CHANNELS } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useChannel } from '@/features/content/useVideo';
import { useVideoSearch } from '@/features/content/useVideoSearch';
import { formatCompact } from '@/lib/format';
import { findPublicChannel } from '@/services/youtubePublic';

export default function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const preferences = useProfileStore((state) => state.preferences);
  const toggleTrusted = useProfileStore((state) => state.toggleTrustedChannel);
  const toggleHidden = useProfileStore((state) => state.toggleHiddenChannel);
  const { channel: remoteChannel, loading, error } = useChannel(id);
  const channel = remoteChannel ?? findPublicChannel(id) ?? CHANNELS.find((item) => item.id === id);
  const search = useVideoSearch({ channelId: id, limit: 12 });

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
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <Text variant="caption" color={colors.textMuted}>Canal</Text>
      </View>

      <View style={{ alignItems: 'center', gap: 8, marginTop: 14 }}>
        <Avatar name={channel.name} size={64} {...(channel.avatarUrl ? { uri: channel.avatarUrl } : {})} />
        <Text variant="heading">{channel.name}</Text>
        <Text variant="caption" color={colors.textMuted}>
          {channel.handle ?? ''}
          {channel.subscriberCount !== undefined ? ` · ${formatCompact(channel.subscriberCount)} inscritos` : ''}
          {channel.videoCount !== undefined ? ` · ${formatCompact(channel.videoCount)} vídeos` : ''}
        </Text>
        {channel.description ? (
          <Text variant="small" color={colors.textMuted} align="center" style={{ maxWidth: 320 }}>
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

      {search.setupRequired && search.source !== 'youtube_public' && search.source !== 'youtube' ? (
        <View style={{ marginTop: 14 }}>
          <Notice
            title="YouTube não conectado"
            body={`${search.setupRequired.hint} Variável: ${search.setupRequired.envVar}.`}
          />
        </View>
      ) : null}
      {search.source === 'youtube_public' ? (
        <Text variant="caption" color={colors.textMuted} style={{ marginTop: 12 }}>
          Vídeos reais do YouTube via feed público deste canal.
        </Text>
      ) : null}

      <View style={{ marginTop: 18 }}>
        <Text variant="micro" color={colors.textMuted}>CONTEÚDOS</Text>
        {search.loading ? <Loader label="Buscando vídeos do canal…" /> : null}
        {search.items.map((video) => (
          <VideoRow
            key={video.id}
            video={video}
            onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
          />
        ))}
        {search.items.length === 0 && !search.loading ? (
          <Text variant="caption" color={colors.textMuted} style={{ marginTop: 10 }}>
            Nenhum vídeo encontrado para este canal.
          </Text>
        ) : null}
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
    </Screen>
  );
}
