import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Lightbulb, Plus, Trash2 } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { VideoRow } from '@/components/content/VideoCards';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { VIDEOS, categoryLabel } from '@/data/demo/catalog';
import { useLibraryStore } from '@/state/library';
import { useContentStore } from '@/state/content';
import { useVideoResolver } from '@/features/content/useVideo';

export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const collections = useLibraryStore((state) => state.collections);
  const concepts = useLibraryStore((state) => state.concepts);
  const addVideo = useLibraryStore((state) => state.addVideoToCollection);
  const addConcept = useLibraryStore((state) => state.addConceptToCollection);
  const deleteCollection = useLibraryStore((state) => state.deleteCollection);
  const collection = collections.find((item) => item.id === id);
  const cachedVideos = useContentStore((state) => state.videos);
  const resolve = useVideoResolver();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mode, setMode] = useState('video');
  const [query, setQuery] = useState('');

  if (!collection) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Coleção não encontrada" description="Ela pode ter sido excluída." />
      </Screen>
    );
  }

  const term = query.trim().toLocaleLowerCase();
  const allVideos = [...new Map([...Object.values(cachedVideos), ...VIDEOS].map((video) => [video.id, video])).values()];
  const filteredVideos = allVideos.filter((video) =>
    `${video.title} ${video.channelName}`.toLocaleLowerCase().includes(term),
  );
  const filteredConcepts = concepts.filter((concept) =>
    `${concept.name} ${concept.explanation}`.toLocaleLowerCase().includes(term),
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
          accessibilityLabel="Adicionar à coleção"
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
            description="Adicione vídeos e conceitos para começar. Uma coleção é uma intenção, não uma pasta morta."
          />
        ) : (
          collection.videoIds.map((videoId) => {
            const video = resolve(videoId);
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

      {collection.conceptIds.length > 0 ? (
        <View style={{ marginTop: 18 }}>
          <Text variant="micro" color={colors.textMuted}>CONCEITOS</Text>
          {collection.conceptIds.map((conceptId) => {
            const concept = concepts.find((item) => item.id === conceptId);
            if (!concept) return null;
            return (
              <Pressable
                key={conceptId}
                onPress={() => router.push({ pathname: '/concept/[id]', params: { id: concept.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line }}
              >
                <Lightbulb size={16} color={colors.textSecondary} strokeWidth={1.5} />
                <View style={{ flex: 1 }}>
                  <Text variant="small">{concept.name}</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {concept.categoryId ? categoryLabel(concept.categoryId) : 'Sem categoria'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Adicionar à coleção">
        <View style={{ gap: 12 }}>
          <Segmented
            options={[
              { id: 'video', label: 'Vídeos' },
              { id: 'concept', label: 'Conceitos' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder={mode === 'video' ? 'Buscar vídeo' : 'Buscar conceito'}
          />
          {mode === 'video'
            ? filteredVideos.map((video) => {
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
              })
            : filteredConcepts.map((concept) => {
                const already = collection.conceptIds.includes(concept.id);
                return (
                  <View key={concept.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text variant="small" numberOfLines={1}>{concept.name}</Text>
                      <Text variant="caption" color={colors.textMuted} numberOfLines={1}>{concept.explanation}</Text>
                    </View>
                    <IconButton
                      accessibilityLabel={already ? 'Já adicionado' : `Adicionar ${concept.name}`}
                      icon={<Plus size={16} color={already ? colors.textMuted : colors.text} />}
                      onPress={() => !already && addConcept(collection.id, concept.id)}
                      disabled={already}
                    />
                  </View>
                );
              })}
          {mode === 'concept' && concepts.length === 0 ? (
            <Text variant="caption" color={colors.textMuted}>
              Nenhum conceito ainda. Crie um na aba Biblioteca → Conceitos.
            </Text>
          ) : null}
        </View>
      </Sheet>
    </Screen>
  );
}
