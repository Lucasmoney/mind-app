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
import { VideoRow } from '@/components/content/VideoCards';
import { CHANNELS, VIDEOS } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';

export default function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const preferences = useProfileStore((state) => state.preferences);
  const toggleTrusted = useProfileStore((state) => state.toggleTrustedChannel);
  const toggleHidden = useProfileStore((state) => state.toggleHiddenChannel);
  const channel = CHANNELS.find((item) => item.id === id);
  const videos = VIDEOS.filter((video) => video.channelId === id);

  if (!channel) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Canal não encontrado" description="Este canal não está no catálogo." />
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
        <Avatar name={channel.name} size={64} />
        <Text variant="heading">{channel.name}</Text>
        <Text variant="caption" color={colors.textMuted}>{channel.handle} · {videos.length} conteúdos</Text>
        <Text variant="small" color={colors.textMuted} align="center" style={{ maxWidth: 300 }}>{channel.description}</Text>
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

      <View style={{ marginTop: 14 }}>
        <Notice title="Catálogo de demonstração" body="Este canal é fictício e existe para testar a interface. Nenhum dado real de canal é usado." />
      </View>

      <View style={{ marginTop: 18 }}>
        <Text variant="micro" color={colors.textMuted}>CONTEÚDOS</Text>
        {videos.map((video) => (
          <VideoRow
            key={video.id}
            video={video}
            onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
          />
        ))}
      </View>
    </Screen>
  );
}
