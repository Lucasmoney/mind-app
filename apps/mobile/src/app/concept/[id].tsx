import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Check, Link2, Trash2, X } from 'lucide-react-native';
import { colors, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { VideoRow } from '@/components/content/VideoCards';
import { categoryLabel } from '@/data/demo/catalog';
import { useVideoResolver } from '@/features/content/useVideo';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { shortDate } from '@/lib/format';

export default function ConceptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const concepts = useLibraryStore((state) => state.concepts);
  const connections = useLibraryStore((state) => state.connections);
  const updateConcept = useLibraryStore((state) => state.updateConcept);
  const deleteConcept = useLibraryStore((state) => state.deleteConcept);
  const addConnection = useLibraryStore((state) => state.addConnection);
  const setConnectionStatus = useLibraryStore((state) => state.setConnectionStatus);
  const showToast = useUiStore((state) => state.showToast);
  const concept = concepts.find((item) => item.id === id);
  const resolve = useVideoResolver();

  const [explanation, setExplanation] = useState(concept?.explanation ?? '');
  const [note, setNote] = useState(concept?.note ?? '');
  const [target, setTarget] = useState<string | undefined>(undefined);
  const [relation, setRelation] = useState('se relaciona com');

  if (!concept) {
    return (
      <Screen>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} />} onPress={() => router.back()} />
        <EmptyState title="Conceito não encontrado" description="Ele pode ter sido excluído." />
      </Screen>
    );
  }

  const related = connections.filter(
    (connection) => connection.fromConceptId === concept.id || connection.toConceptId === concept.id,
  );
  const others = concepts.filter((item) => item.id !== concept.id);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Conceito</Text>
          <Text variant="small" numberOfLines={1}>{concept.name}</Text>
        </View>
        <IconButton
          accessibilityLabel="Excluir conceito"
          icon={<Trash2 size={18} color={colors.danger} strokeWidth={1.5} />}
          onPress={() =>
            Alert.alert('Excluir conceito?', 'As conexões ligadas a ele também serão removidas.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir',
                style: 'destructive',
                onPress: () => {
                  deleteConcept(concept.id);
                  router.back();
                },
              },
            ])
          }
        />
      </View>

      <View style={{ marginTop: 18, gap: 6 }}>
        <Text variant="title">{concept.name}</Text>
        <Text variant="caption" color={colors.textMuted}>
          {concept.categoryId ? categoryLabel(concept.categoryId) : 'Sem categoria'} · criado em {shortDate(concept.createdAt)}
          {concept.origin ? ` · ${concept.origin}` : ''}
        </Text>
      </View>

      <View style={{ marginTop: 18, gap: 10 }}>
        <Text variant="micro" color={colors.textMuted}>EXPLICAÇÃO</Text>
        <Field value={explanation} onChangeText={setExplanation} multiline placeholder="O que é este conceito, com suas palavras?" />
        <Text variant="micro" color={colors.textMuted}>SUA ANOTAÇÃO</Text>
        <Field value={note} onChangeText={setNote} multiline placeholder="Uma dúvida, um exemplo, uma conexão..." />
        <Button
          label="Salvar alterações"
          size="sm"
          onPress={() => {
            updateConcept(concept.id, { explanation, note });
            showToast('Conceito atualizado.');
          }}
        />
      </View>

      {concept.videoIds.length > 0 ? (
        <View style={{ marginTop: 24 }}>
          <Text variant="micro" color={colors.textMuted}>VÍDEOS RELACIONADOS</Text>
          {concept.videoIds.map((videoId) => {
            const video = resolve(videoId);
            if (!video) return null;
            return (
              <VideoRow
                key={videoId}
                video={video}
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: videoId } })}
              />
            );
          })}
        </View>
      ) : null}

      <View style={{ marginTop: 24, gap: 10 }}>
        <Text variant="micro" color={colors.textMuted}>CONEXÕES ({related.length})</Text>
        {related.length === 0 ? (
          <Text variant="caption" color={colors.textMuted}>Nenhuma conexão ainda. Relacione este conceito a outro.</Text>
        ) : (
          related.map((connection) => {
            const isFrom = connection.fromConceptId === concept.id;
            const otherId = isFrom ? connection.toConceptId : connection.fromConceptId;
            const other = concepts.find((item) => item.id === otherId);
            return (
              <View key={connection.id} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 10, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Link2 size={13} color={colors.textMuted} />
                  <Text variant="caption" color={colors.textMuted}>{connection.relation}</Text>
                  <Text variant="caption" color={connection.status === 'accepted' ? colors.textSecondary : colors.textMuted} style={{ marginLeft: 'auto' }}>
                    {connection.status === 'accepted' ? 'aceita' : connection.status === 'suggested' ? 'sugerida' : 'rejeitada'}
                  </Text>
                </View>
                <Text variant="small">{other?.name ?? 'Conceito removido'}</Text>
                {connection.status === 'suggested' ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button label="Aceitar" size="sm" variant="secondary" icon={<Check size={12} color={colors.text} />} onPress={() => setConnectionStatus(connection.id, 'accepted')} />
                    <Button label="Rejeitar" size="sm" variant="ghost" icon={<X size={12} color={colors.textMuted} />} onPress={() => setConnectionStatus(connection.id, 'rejected')} />
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>

      <View style={{ marginTop: 22, gap: 10 }}>
        <Text variant="micro" color={colors.textMuted}>NOVA CONEXÃO</Text>
        <Field value={relation} onChangeText={setRelation} placeholder="Relação (ex.: leva a, contradiz, explica)" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {others.map((item) => (
            <Chip key={item.id} label={item.name} selected={target === item.id} onPress={() => setTarget(item.id)} />
          ))}
        </View>
        <Button
          label="Conectar"
          size="sm"
          disabled={!target || !relation.trim()}
          onPress={() => {
            if (!target) return;
            addConnection({ fromConceptId: concept.id, toConceptId: target, relation: relation.trim(), status: 'accepted', createdBy: 'user' });
            setTarget(undefined);
            showToast('Conexão criada.');
          }}
        />
      </View>
    </Screen>
  );
}
