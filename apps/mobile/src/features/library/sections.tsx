import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Bookmark,
  BookmarkX,
  ChevronRight,
  Clock,
  FileText,
  Lightbulb,
  Network,
  Plus,
  StickyNote,
} from 'lucide-react-native';
import type { Summary } from '@mind/core';
import { colors, fonts } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Chip';
import { VideoRow } from '@/components/content/VideoCards';
import { CATEGORIES, categoryLabel } from '@/data/demo/catalog';
import { useVideoResolver } from '@/features/content/useVideo';
import { useLibraryStore } from '@/state/library';
import { shortDate } from '@/lib/format';

export interface LibraryFilters {
  category: string | 'all';
  onlyFavorites: boolean;
  onlyWatchLater: boolean;
}

function RowShell({
  icon,
  title,
  subtitle,
  onPress,
  right,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon}
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="small" style={{ fontFamily: fonts.medium }} numberOfLines={1}>{title}</Text>
        <Text variant="caption" color={colors.textMuted} numberOfLines={2}>{subtitle}</Text>
      </View>
      {right ?? <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.5} />}
    </Pressable>
  );
}

export function SavedSection({
  filters,
  onCreateCollection,
}: {
  filters: LibraryFilters;
  onCreateCollection: () => void;
}) {
  const router = useRouter();
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const collections = useLibraryStore((state) => state.collections);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const resolve = useVideoResolver();

  const filtered = useMemo(
    () =>
      savedVideos
        .filter((entry) => (filters.onlyFavorites ? entry.list === 'favorites' : true))
        .filter((entry) => (filters.onlyWatchLater ? entry.list === 'watch_later' : true))
        .filter((entry) => {
          const video = resolve(entry.videoId);
          if (!video) return false;
          if (filters.category === 'all') return true;
          return video.categoryIds.includes(filters.category);
        })
        .flatMap((entry) => {
          const video = resolve(entry.videoId);
          return video ? [{ entry, video }] : [];
        }),
    [savedVideos, filters, resolve],
  );

  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="micro" color={colors.textMuted}>COLEÇÕES</Text>
          <Pressable onPress={onCreateCollection} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Plus size={12} color={colors.textMuted} />
            <Text variant="caption" color={colors.textMuted}>Nova</Text>
          </Pressable>
        </View>
        {collections.length === 0 ? (
          <Text variant="caption" color={colors.textMuted}>Nenhuma coleção ainda. Crie uma para agrupar vídeos e conceitos.</Text>
        ) : (
          collections.map((collection) => (
            <RowShell
              key={collection.id}
              icon={<Bookmark size={16} color={colors.textSecondary} strokeWidth={1.5} />}
              title={collection.name}
              subtitle={`${collection.videoIds.length} vídeos · ${collection.conceptIds.length} conceitos`}
              onPress={() => router.push({ pathname: '/collection/[id]', params: { id: collection.id } })}
            />
          ))
        )}
      </View>

      <View>
        <Text variant="micro" color={colors.textMuted}>SALVOS</Text>
        <View style={{ marginTop: 4 }}>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Bookmark size={22} color={colors.textMuted} strokeWidth={1.4} />}
              title="Nada salvo com esses filtros"
              description="Salve um vídeo no player ou ajuste os filtros da biblioteca."
            />
          ) : (
            filtered.map(({ entry, video }) => (
              <VideoRow
                key={`${entry.videoId}-${entry.list}`}
                video={video}
                saved
                onToggleSave={() => toggleSaved(entry.videoId, entry.list)}
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
              />
            ))
          )}
        </View>
      </View>
    </View>
  );
}

export function HistorySection({ filters }: { filters: LibraryFilters }) {
  const router = useRouter();
  const progress = useLibraryStore((state) => state.progress);
  const clearHistory = useLibraryStore((state) => state.clearHistory);
  const resolve = useVideoResolver();

  const entries = useMemo(
    () =>
      Object.values(progress)
        .filter((entry) => {
          const video = resolve(entry.videoId);
          if (!video) return false;
          if (filters.category === 'all') return true;
          return video.categoryIds.includes(filters.category);
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [progress, filters, resolve],
  );

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Clock size={22} color={colors.textMuted} strokeWidth={1.4} />}
        title="Histórico vazio"
        description="Os vídeos que você começa aparecem aqui, com o ponto exato para continuar."
      />
    );
  }

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="micro" color={colors.textMuted}>{entries.length} VÍDEOS</Text>
        <Pressable
          onPress={() =>
            Alert.alert('Limpar histórico?', 'Isso não apaga suas anotações nem resumos.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Limpar', style: 'destructive', onPress: clearHistory },
            ])
          }
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <BookmarkX size={12} color={colors.textMuted} />
          <Text variant="caption" color={colors.textMuted}>Limpar</Text>
        </Pressable>
      </View>
      {entries.map((entry) => {
        const video = resolve(entry.videoId);
        if (!video) return null;
        return (
          <VideoRow
            key={entry.videoId}
            video={video}
            progress={entry.positionSeconds / entry.durationSeconds}
            onPress={() => router.push({ pathname: '/player/[id]', params: { id: video.id } })}
          />
        );
      })}
    </View>
  );
}

export function SummariesSection() {
  const summaries = useLibraryStore((state) => state.summaries);
  const deleteSummary = useLibraryStore((state) => state.deleteSummary);
  const resolve = useVideoResolver();
  const [selected, setSelected] = useState<Summary | null>(null);

  if (summaries.length === 0) {
    return (
      <EmptyState
        icon={<FileText size={22} color={colors.textMuted} strokeWidth={1.4} />}
        title="Nenhum resumo salvo"
        description="No player, abra o Mind AI e salve um resumo para encontrá-lo aqui."
      />
    );
  }

  return (
    <View>
      {summaries.map((summary) => {
        const video = resolve(summary.videoId);
        return (
          <RowShell
            key={summary.id}
            icon={<FileText size={16} color={colors.textSecondary} strokeWidth={1.5} />}
            title={video?.title ?? 'Resumo'}
            subtitle={`${summary.mode} · ${shortDate(summary.createdAt)} · ${summary.provider}`}
            onPress={() => setSelected(summary)}
          />
        );
      })}
      <Sheet visible={Boolean(selected)} onClose={() => setSelected(null)} title="Resumo">
        {selected ? (
          <View style={{ gap: 14 }}>
            <Text variant="subheading">{selected.content.centralIdea}</Text>
            <Text variant="small" color={colors.textSecondary}>{selected.content.overview}</Text>
            {selected.content.keyPoints.map((point) => (
              <Text key={point} variant="small" color={colors.textMuted}>• {point}</Text>
            ))}
            <Button
              label="Excluir resumo"
              variant="danger"
              size="sm"
              onPress={() => {
                deleteSummary(selected.id);
                setSelected(null);
              }}
            />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

export function MapsSection() {
  const router = useRouter();
  const mindmaps = useLibraryStore((state) => state.mindmaps);

  if (mindmaps.length === 0) {
    return (
      <EmptyState
        icon={<Network size={22} color={colors.textMuted} strokeWidth={1.4} />}
        title="Nenhum mapa mental"
        description="Gere um mapa no Mind AI ou crie um manual para conectar suas ideias."
      />
    );
  }

  return (
    <View>
      {mindmaps.map((map) => (
        <RowShell
          key={map.id}
          icon={<Network size={16} color={colors.textSecondary} strokeWidth={1.5} />}
          title={map.title}
          subtitle={`${map.nodes.length} nós · ${map.source === 'ai' ? 'Mind AI' : 'manual'} · ${shortDate(map.updatedAt)}`}
          onPress={() => router.push({ pathname: '/mindmap/[id]', params: { id: map.id } })}
        />
      ))}
    </View>
  );
}

export function NotesSection() {
  const router = useRouter();
  const notes = useLibraryStore((state) => state.notes);
  const addNote = useLibraryStore((state) => state.addNote);

  const create = () => {
    const note = addNote({ title: 'Nova anotação', body: '' });
    router.push({ pathname: '/note/[id]', params: { id: note.id } });
  };

  return (
    <View style={{ gap: 10 }}>
      <Button label="Nova anotação" size="sm" variant="secondary" icon={<Plus size={13} color={colors.text} />} onPress={create} />
      {notes.length === 0 ? (
        <EmptyState
          icon={<StickyNote size={22} color={colors.textMuted} strokeWidth={1.4} />}
          title="Nenhuma anotação"
          description="Escrever com suas palavras é uma das formas mais eficazes de aprender."
        />
      ) : (
        notes.map((note) => (
          <RowShell
            key={note.id}
            icon={<StickyNote size={16} color={colors.textSecondary} strokeWidth={1.5} />}
            title={note.title}
            subtitle={`${note.body.slice(0, 90) || 'Vazia'} · ${shortDate(note.updatedAt)}`}
            onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
          />
        ))
      )}
    </View>
  );
}

export function ConceptsSection() {
  const router = useRouter();
  const concepts = useLibraryStore((state) => state.concepts);
  const connections = useLibraryStore((state) => state.connections);
  const addConcept = useLibraryStore((state) => state.addConcept);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [explanation, setExplanation] = useState('');
  const [category, setCategory] = useState('philosophy');

  const create = () => {
    if (!name.trim()) return;
    const concept = addConcept({ name, explanation, categoryId: category });
    setName('');
    setExplanation('');
    setOpen(false);
    router.push({ pathname: '/concept/[id]', params: { id: concept.id } });
  };

  return (
    <View style={{ gap: 14 }}>
      <Button
        label="Novo conceito"
        size="sm"
        variant="secondary"
        icon={<Plus size={13} color={colors.text} />}
        onPress={() => setOpen(true)}
      />
      {concepts.length === 0 ? (
        <EmptyState
          icon={<Lightbulb size={22} color={colors.textMuted} strokeWidth={1.4} />}
          title="Seu segundo cérebro está vazio"
          description="Crie um conceito agora ou salve um pelo Mind AI. Depois conecte ideias entre si."
        />
      ) : (
        <View>
          {concepts.map((concept) => {
            const count = connections.filter(
              (connection) => connection.fromConceptId === concept.id || connection.toConceptId === concept.id,
            ).length;
            return (
              <RowShell
                key={concept.id}
                icon={<Lightbulb size={16} color={colors.textSecondary} strokeWidth={1.5} />}
                title={concept.name}
                subtitle={`${concept.categoryId ? categoryLabel(concept.categoryId) : 'Sem categoria'} · ${count} conexões`}
                onPress={() => router.push({ pathname: '/concept/[id]', params: { id: concept.id } })}
              />
            );
          })}
        </View>
      )}

      <Sheet visible={open} onClose={() => setOpen(false)} title="Novo conceito">
        <View style={{ gap: 14 }}>
          <Field value={name} onChangeText={setName} placeholder="Nome do conceito" maxLength={80} />
          <Field
            value={explanation}
            onChangeText={setExplanation}
            placeholder="Explique com suas palavras"
            multiline
          />
          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>CATEGORIA</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.slice(0, 14).map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  selected={category === item.id}
                  onPress={() => setCategory(item.id)}
                />
              ))}
            </View>
          </View>
          <Button label="Criar conceito" onPress={create} disabled={!name.trim()} />
        </View>
      </Sheet>
    </View>
  );
}
