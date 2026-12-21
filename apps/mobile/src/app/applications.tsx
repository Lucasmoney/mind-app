import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, ChevronRight, Plus, Trash2 } from 'lucide-react-native';
import { KNOWLEDGE_TREE, type KnowledgeNode, type PracticalApplication } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Field } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { VIDEO_BY_ID } from '@/data/demo/catalog';
import { shortDate } from '@/lib/format';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useVideosStore } from '@/state/videos';
import { useUiStore } from '@/state/ui';

export default function ApplicationsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ categoryId?: string | string[]; subcategoryId?: string | string[] }>();
  const paramCategoryId = typeof params.categoryId === 'string' ? params.categoryId : undefined;
  const paramSubcategoryId = typeof params.subcategoryId === 'string' ? params.subcategoryId : undefined;

  const applications = useEconomyStore((state) => state.applications);
  const customBranches = useEconomyStore((state) => state.customBranches);
  const customSubcategories = useEconomyStore((state) => state.customSubcategories);
  const logApplication = useEconomyStore((state) => state.logApplication);
  const removeApplication = useEconomyStore((state) => state.removeApplication);

  const progress = useLibraryStore((state) => state.progress);
  const savedVideos = useLibraryStore((state) => state.savedVideos);
  const getVideoById = useVideosStore((state) => state.getVideoById);
  const showToast = useUiStore((state) => state.showToast);

  const allBranches = useMemo(
    () => [...KNOWLEDGE_TREE, ...customBranches],
    [customBranches],
  );

  const defaultCategoryId = useMemo(() => {
    if (paramCategoryId && allBranches.some((b) => b.id === paramCategoryId)) return paramCategoryId;
    return allBranches[0]?.id ?? 'philosophy';
  }, [allBranches, paramCategoryId]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [subcategoryId, setSubcategoryId] = useState<string | undefined>(paramSubcategoryId);
  const [description, setDescription] = useState('');
  const [result, setResult] = useState('');
  const [relatedContentId, setRelatedContentId] = useState<string | undefined>(undefined);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (paramCategoryId && allBranches.some((b) => b.id === paramCategoryId)) {
      setCategoryId(paramCategoryId);
      setSubcategoryId(paramSubcategoryId);
    }
  }, [allBranches, paramCategoryId, paramSubcategoryId]);

  const subcategoriesForSelected = useMemo(() => {
    const branch = allBranches.find((b) => b.id === categoryId);
    const custom = customSubcategories[categoryId] ?? [];
    return [...(branch?.nodes ?? []), ...custom];
  }, [allBranches, categoryId, customSubcategories]);

  const candidateVideos = useMemo(() => {
    const seen = new Set<string>();
    const list: { id: string; title: string }[] = [];
    for (const id of [...Object.keys(progress), ...savedVideos.map((v) => v.videoId)]) {
      if (seen.has(id)) continue;
      seen.add(id);
      const video = getVideoById(id) ?? VIDEO_BY_ID[id];
      if (video) list.push({ id: video.id, title: video.title });
    }
    return list;
  }, [getVideoById, progress, savedVideos]);

  const impactedCategoriesCount = useMemo(
    () => new Set(applications.map((item) => item.categoryId)).size,
    [applications],
  );

  const branchLabel = (id: string) =>
    allBranches.find((branch) => branch.id === id)?.label ?? id;

  const subcategoryLabel = (catId: string, subId?: string): string | undefined => {
    if (!subId) return undefined;
    const branch = allBranches.find((b) => b.id === catId);
    const nodes: KnowledgeNode[] = [...(branch?.nodes ?? []), ...(customSubcategories[catId] ?? [])];
    return nodes.find((n) => n.id === subId)?.title;
  };

  const openNewSheet = () => {
    setCategoryId(defaultCategoryId);
    setSubcategoryId(paramSubcategoryId);
    setTitleError(undefined);
    setSheetOpen(true);
  };

  const handleSubmit = () => {
    if (!title.trim()) {
      setTitleError('Informe um nome para a aplicação.');
      return;
    }
    const relatedVideo = relatedContentId
      ? candidateVideos.find((v) => v.id === relatedContentId)
      : undefined;

    const { awardOutcome } = logApplication({
      title: title.trim(),
      categoryId,
      ...(subcategoryId ? { subcategoryId } : {}),
      description: description.trim(),
      result: result.trim(),
      ...(relatedVideo
        ? { relatedContentId: relatedVideo.id, relatedContentTitle: relatedVideo.title }
        : {}),
    });

    if (awardOutcome.ok && awardOutcome.granted) {
      showToast(`+${awardOutcome.granted.xp} XP · +${awardOutcome.granted.coins} moedas`, 'reward');
    } else {
      showToast('Aplicação registrada.');
    }

    setTitle('');
    setDescription('');
    setResult('');
    setRelatedContentId(undefined);
    setTitleError(undefined);
    setSheetOpen(false);
  };

  const confirmDelete = (item: PracticalApplication) => {
    Alert.alert('Remover aplicação', `Deseja remover "${item.title}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => {
          removeApplication(item.id);
          showToast('Aplicação removida.');
        },
      },
    ]);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <Text variant="subheading" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          Conhecimento aplicado
        </Text>
        <Button
          label="Registrar"
          size="sm"
          variant="secondary"
          icon={<Plus size={13} color={colors.text} strokeWidth={1.6} />}
          onPress={openNewSheet}
        />
      </View>

      <Text variant="small" color={colors.textMuted} style={{ marginTop: space.sm }}>
        Conhecimento só se consolida quando vira ação prática. Assistir a um vídeo não conta como aplicação.
      </Text>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>
            {applications.length}
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            Aplicações registradas
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>
            {impactedCategoriesCount}
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            Categorias impactadas
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="micro" color={colors.textMuted}>
          REGISTROS PRÁTICOS
        </Text>

        {applications.length === 0 ? (
          <View style={styles.emptyBox}>
            <EmptyState
              icon={<CheckCircle2 size={24} color={colors.textMuted} strokeWidth={1.4} />}
              title="Nenhuma aplicação registrada"
              description="Transforme um conceito estudado em ação concreta no seu dia a dia e registre o resultado observado."
              action={
                <Button
                  label="Registrar primeira aplicação"
                  size="sm"
                  onPress={openNewSheet}
                />
              }
            />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {applications.map((item) => {
              const subName = subcategoryLabel(item.categoryId, item.subcategoryId);
              const contentTitle =
                item.relatedContentTitle ??
                (item.relatedContentId
                  ? (getVideoById(item.relatedContentId) ?? VIDEO_BY_ID[item.relatedContentId])?.title
                  : undefined);

              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.metaRow}>
                        <Text variant="micro" color={colors.textSecondary}>
                          {branchLabel(item.categoryId).toUpperCase()}
                        </Text>
                        {subName ? (
                          <Text variant="caption" color={colors.textMuted}>
                            · {subName}
                          </Text>
                        ) : null}
                        <Text variant="caption" color={colors.textMuted}>
                          · {shortDate(item.date || item.createdAt)}
                        </Text>
                      </View>
                      <Text variant="bodyStrong">{item.title}</Text>
                    </View>
                    <Pressable
                      onPress={() => confirmDelete(item)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={`Remover ${item.title}`}
                    >
                      <Trash2 size={15} color={colors.textMuted} strokeWidth={1.5} />
                    </Pressable>
                  </View>

                  {item.description ? (
                    <View style={{ gap: 2 }}>
                      <Text variant="micro" color={colors.textMuted}>
                        O QUE APLICOU
                      </Text>
                      <Text variant="small" color={colors.textSecondary}>
                        {item.description}
                      </Text>
                    </View>
                  ) : null}

                  {item.result ? (
                    <View style={{ gap: 2 }}>
                      <Text variant="micro" color={colors.textMuted}>
                        RESULTADO OBSERVADO
                      </Text>
                      <Text variant="small" color={colors.text}>
                        {item.result}
                      </Text>
                    </View>
                  ) : null}

                  {item.relatedContentId ? (
                    <Pressable
                      onPress={() => router.push(`/player/${item.relatedContentId}`)}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.contentLink, { opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={{ flex: 1 }}>
                        Conteúdo: {contentTitle ?? 'Abrir conteúdo'}
                      </Text>
                      <ChevronRight size={13} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </View>

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Nova aplicação"
      >
        <View style={{ gap: 16 }}>
          <Field
            label="Nome da aplicação"
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (titleError) setTitleError(undefined);
            }}
            placeholder="Ex.: Checklist de revisão semanal"
            error={titleError}
            maxLength={80}
          />

          <View style={{ gap: 8 }}>
            <Text variant="caption" color={colors.textMuted}>
              Categoria
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {allBranches.map((branch) => (
                <Chip
                  key={branch.id}
                  label={branch.label}
                  selected={categoryId === branch.id}
                  onPress={() => {
                    setCategoryId(branch.id);
                    setSubcategoryId(undefined);
                  }}
                />
              ))}
            </ScrollView>
          </View>

          {subcategoriesForSelected.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text variant="caption" color={colors.textMuted}>
                Subcategoria (opcional)
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                <Chip
                  label="Nenhuma"
                  selected={!subcategoryId}
                  onPress={() => setSubcategoryId(undefined)}
                />
                {subcategoriesForSelected.map((node) => (
                  <Chip
                    key={node.id}
                    label={node.title}
                    selected={subcategoryId === node.id}
                    onPress={() => setSubcategoryId(node.id)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <Field
            label="O que você aplicou na prática"
            value={description}
            onChangeText={setDescription}
            placeholder="Descreva a ação executada no mundo real..."
            multiline
            maxLength={400}
          />

          <Field
            label="Resultado observado"
            value={result}
            onChangeText={setResult}
            placeholder="O que mudou, funcionou ou precisa de ajuste?"
            multiline
            maxLength={400}
          />

          <View style={{ gap: 8 }}>
            <Text variant="caption" color={colors.textMuted}>
              Conteúdo relacionado (opcional)
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              <Chip
                label="Nenhum"
                selected={!relatedContentId}
                onPress={() => setRelatedContentId(undefined)}
              />
              {candidateVideos.map((video) => (
                <Chip
                  key={video.id}
                  label={video.title}
                  selected={relatedContentId === video.id}
                  onPress={() => setRelatedContentId(video.id)}
                />
              ))}
            </ScrollView>
          </View>

          <Button label="Salvar aplicação" fullWidth onPress={handleSubmit} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: space.lg,
  },
  summaryCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.md,
    gap: 3,
  },
  section: {
    marginTop: space.xxl,
    gap: 12,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.lg,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  contentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    marginTop: 2,
  },
});
