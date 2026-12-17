import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Check, Trash2 } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Field } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { VideoRow } from '@/components/content/VideoCards';
import { useVideoResolver } from '@/features/content/useVideo';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const notes = useLibraryStore((state) => state.notes);
  const updateNote = useLibraryStore((state) => state.updateNote);
  const deleteNote = useLibraryStore((state) => state.deleteNote);
  const showToast = useUiStore((state) => state.showToast);
  const note = notes.find((item) => item.id === id);
  const resolve = useVideoResolver();

  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [tags, setTags] = useState((note?.tags ?? []).join(', '));

  if (!note) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Anotação não encontrada" description="Ela pode ter sido excluída." />
      </Screen>
    );
  }

  const linked = note.videoId ? resolve(note.videoId) : undefined;
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <Screen keyboard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Anotação</Text>
          <Text variant="caption" color={colors.textMuted}>{words} palavras</Text>
        </View>
        <IconButton
          accessibilityLabel="Salvar anotação"
          icon={<Check size={19} color={colors.textSecondary} strokeWidth={1.6} />}
          onPress={() => {
            updateNote(note.id, {
              title,
              body,
              tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
            });
            showToast('Anotação salva.');
          }}
        />
        <IconButton
          accessibilityLabel="Excluir anotação"
          icon={<Trash2 size={18} color={colors.danger} strokeWidth={1.5} />}
          onPress={() =>
            Alert.alert('Excluir anotação?', 'Não pode ser desfeito.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir',
                style: 'destructive',
                onPress: () => {
                  deleteNote(note.id);
                  router.back();
                },
              },
            ])
          }
        />
      </View>

      <View style={{ marginTop: 18, gap: 14 }}>
        <Field value={title} onChangeText={setTitle} placeholder="Título" style={{ fontSize: 22 }} maxLength={80} />
        <Field
          value={body}
          onChangeText={setBody}
          placeholder="Escreva com suas palavras. Uma ideia que você não consegue explicar ainda não é sua."
          multiline
          style={{ minHeight: 240 }}
        />
        <Field value={tags} onChangeText={setTags} placeholder="tags separadas por vírgula" />
      </View>

      {linked ? (
        <View style={{ marginTop: 24 }}>
          <Text variant="micro" color={colors.textMuted}>VÍDEO DE ORIGEM</Text>
          <VideoRow video={linked} onPress={() => router.push({ pathname: '/player/[id]', params: { id: linked.id } })} />
        </View>
      ) : null}

      <Text variant="caption" color={colors.textMuted} style={{ marginTop: 16 }}>
        Criada em {note.createdAt.slice(0, 10)} · atualizada em {note.updatedAt.slice(0, 10)}
      </Text>
    </Screen>
  );
}
