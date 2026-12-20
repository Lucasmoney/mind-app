import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GitCompare, Search, SlidersHorizontal } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { AppHeader } from '@/components/ui/AppHeader';
import { Text } from '@/components/ui/Text';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { IconButton } from '@/components/ui/IconButton';
import { CATEGORIES } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useUiStore } from '@/state/ui';
import { syncLibrary } from '@/services/syncService';
import {
  ConceptsSection,
  HistorySection,
  MapsSection,
  NotesSection,
  SavedSection,
  SummariesSection,
  type LibraryFilters,
} from '@/features/library/sections';

const TABS = [
  { id: 'saved', label: 'Salvos' },
  { id: 'history', label: 'Histórico' },
  { id: 'summaries', label: 'Resumos' },
  { id: 'maps', label: 'Mapas' },
  { id: 'notes', label: 'Anotações' },
  { id: 'concepts', label: 'Conceitos' },
];

export default function LibraryScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const coins = useEconomyStore((state) => state.economy.coins);
  const createCollection = useLibraryStore((state) => state.createCollection);
  const showToast = useUiStore((state) => state.showToast);

  useEffect(() => {
    void syncLibrary();
  }, []);

  const [tab, setTab] = useState('saved');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collectionName, setCollectionName] = useState('');
  const [filters, setFilters] = useState<LibraryFilters>({
    category: 'all',
    onlyFavorites: false,
    onlyWatchLater: false,
  });

  const activeFilterCount =
    (filters.category !== 'all' ? 1 : 0) + (filters.onlyFavorites ? 1 : 0) + (filters.onlyWatchLater ? 1 : 0);

  return (
    <Screen contentStyle={{ paddingHorizontal: 0 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <AppHeader
          title="Biblioteca"
          coins={coins}
          displayName={displayName}
          onProfile={() => router.push('/profile')}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <IconButton
                accessibilityLabel="Comparar conteúdos"
                icon={<GitCompare size={17} color={colors.textSecondary} strokeWidth={1.5} />}
                onPress={() => router.push('/compare')}
              />
              <IconButton
                accessibilityLabel="Pesquisar"
                icon={<Search size={18} color={colors.textSecondary} strokeWidth={1.5} />}
                onPress={() => router.push('/search')}
              />
            </View>
          }
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {TABS.map((item) => (
              <Chip key={item.id} label={item.label} selected={tab === item.id} onPress={() => setTab(item.id)} />
            ))}
          </ScrollView>
          <Pressable onPress={() => setFiltersOpen(true)} hitSlop={10} style={{ marginLeft: 8 }} accessibilityLabel="Filtros da biblioteca">
            <SlidersHorizontal size={16} color={activeFilterCount ? colors.text : colors.textMuted} strokeWidth={1.5} />
          </Pressable>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
        {tab === 'saved' ? (
          <SavedSection filters={filters} onCreateCollection={() => setCollectionOpen(true)} />
        ) : tab === 'history' ? (
          <HistorySection filters={filters} />
        ) : tab === 'summaries' ? (
          <SummariesSection />
        ) : tab === 'maps' ? (
          <MapsSection />
        ) : tab === 'notes' ? (
          <NotesSection />
        ) : (
          <ConceptsSection />
        )}
      </View>

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtros da biblioteca">
        <View style={{ gap: 18 }}>
          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>CATEGORIA</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label="Todas" selected={filters.category === 'all'} onPress={() => setFilters({ ...filters, category: 'all' })} />
              {CATEGORIES.map((category) => (
                <Chip
                  key={category.id}
                  label={category.label}
                  selected={filters.category === category.id}
                  onPress={() => setFilters({ ...filters, category: category.id })}
                />
              ))}
            </View>
          </View>
          <SwitchRow
            title="Somente favoritos"
            value={filters.onlyFavorites}
            onValueChange={(value) => setFilters({ ...filters, onlyFavorites: value })}
          />
          <SwitchRow
            title="Somente assistir depois"
            value={filters.onlyWatchLater}
            onValueChange={(value) => setFilters({ ...filters, onlyWatchLater: value })}
          />
          <Button label="Limpar filtros" variant="secondary" onPress={() => setFilters({ category: 'all', onlyFavorites: false, onlyWatchLater: false })} />
          <Button label="Fechar" onPress={() => setFiltersOpen(false)} />
        </View>
      </Sheet>

      <Sheet visible={collectionOpen} onClose={() => setCollectionOpen(false)} title="Nova coleção">
        <View style={{ gap: 14 }}>
          <Field
            value={collectionName}
            onChangeText={setCollectionName}
            placeholder="Ex.: Filosofia, Projetos, IA"
            autoFocus
            maxLength={48}
          />
          <Button
            label="Criar coleção"
            onPress={() => {
              if (!collectionName.trim()) return;
              createCollection(collectionName);
              showToast('Coleção criada.');
              setCollectionName('');
              setCollectionOpen(false);
            }}
            disabled={!collectionName.trim()}
          />
        </View>
      </Sheet>
    </Screen>
  );
}
