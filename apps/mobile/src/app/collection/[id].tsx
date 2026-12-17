import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { VideoRow } from '@/components/content/VideoCards';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { VIDEOS, VIDEO_BY_ID } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';

export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const collections = useLibraryStore((state) => state.collections);
  const addVideo = useLibraryStore((state) => state.addVideoToCollection);
  const deleteCollection = useLibraryStore((state) => state.deleteCollection);
  const collection = collections.find((item) => item.id === id);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');

  if (!collection) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Coleção não encontrada" description="Ela pode ter sido excluída." />
      </Screen>
    );
  }

  const filtered = VIDEOS.filter((video) =>
    `${video.title} ${video.channelName}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Coleção</Text>
          <Text variant="small" numberOfLines={1}>{collection.name}</Text>
        </View>
        <IconButton
          accessibilityLabel="Adicionar vídeo"
          icon={<Plus size={19} color={colors.textSecondary} />}
          onPress={() => setPickerOpen(true)}
        />
        <IconButton
          accessibilityLabel="Excluir coleção"
          icon={<Trash2 size={18} color={colors.danger} strokeWidth={1.5} />}
          onPress={() =>
            Alert.alert('Excluir coleção?', 'Os vídeos continuam na biblioteca.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir',
                style: 'destructive',
                onPress: () => {
                  deleteCollection(collection.id);
                  router.back();
                },
              },
            ])
          }
        />
      </View>

      <Text variant="title" style={{ marginTop: 14 }}>{collection.name}</Text>
      <Text variant="caption" color={colors.textMuted}>
        {collection.videoIds.length} vídeos · {collection.conceptIds.length} conceitos
      </Text>

      <View style={{ marginTop: 16 }}>
        {collection.videoIds.length === 0 ? (
          <EmptyState
            title="Coleção vazia"
            description="Adicione vídeos para começar. Uma coleção é uma intenção, não uma pasta morta."
          />
        ) : (
          collection.videoIds.map((videoId) => {
            const video = VIDEO_BY_ID[videoId];
            if (!video) return null;
            return (
              <VideoRow
                key={videoId}
                video={video}
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: videoId } })}
              />
            );
          })
        )}
      </View>

      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Adicionar vídeo">
        <View style={{ gap: 12 }}>
          <Field value={query} onChangeText={setQuery} placeholder="Buscar no catálogo" />
          {filtered.map((video) => {
            const already = collection.videoIds.includes(video.id);
            return (
              <View key={video.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text variant="small" numberOfLines={1}>{video.title}</Text>
                  <Text variant="caption" color={colors.textMuted}>{video.channelName}</Text>
                </View>
                <IconButton
                  accessibilityLabel={already ? 'Já adicionado' : `Adicionar ${video.title}`}
                  icon={<Plus size={16} color={already ? colors.textMuted : colors.text} />}
                  onPress={() => !already && addVideo(collection.id, video.id)}
                  disabled={already}
                />
              </View>
            );
          })}
        </View>
      </Sheet>
    </Screen>
  );
}
