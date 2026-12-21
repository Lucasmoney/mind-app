import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Minus, Plus, Swords } from 'lucide-react-native';
import {
  CHALLENGES,
  KNOWLEDGE_TREE,
  missionProgress,
  missionState,
  type CustomKnowledgeBranch,
  type Mission,
} from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { CATEGORY_LABEL } from '@/data/demo/catalog';
import { useEconomyStore } from '@/state/economy';
import { useUiStore } from '@/state/ui';
import { syncEconomy } from '@/services/syncService';

type MissionTabId = 'daily' | 'weekly' | 'challenges' | 'projects' | 'done';

const TABS: { id: MissionTabId; label: string }[] = [
  { id: 'daily', label: 'Diárias' },
  { id: 'weekly', label: 'Semanais' },
  { id: 'challenges', label: 'Desafios' },
  { id: 'projects', label: 'Projetos' },
  { id: 'done', label: 'Concluídas' },
];

function resolveCategoryTag(
  mission: Mission,
  customBranches: readonly CustomKnowledgeBranch[],
): string | undefined {
  const categoryId = mission.progressContexts?.[0];
  if (!categoryId) return undefined;
  return (
    KNOWLEDGE_TREE.find((branch) => branch.id === categoryId)?.label ??
    customBranches.find((branch) => branch.id === categoryId)?.label ??
    CATEGORY_LABEL[categoryId]
  );
}

function MissionRow({
  mission,
  categoryTag,
  onClaim,
  onComplete,
}: {
  mission: Mission;
  categoryTag?: string;
  onClaim: () => void;
  onComplete: () => void;
}) {
  const state = missionState(mission, new Date().toISOString());
  const ratio = missionProgress(mission);
  const isManual =
    mission.kind === 'custom' ||
    mission.kind === 'video' ||
    mission.id.startsWith('mission-challenge-custom');

  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text variant="small" style={{ fontFamily: fonts.medium }}>{mission.title}</Text>
            {categoryTag ? (
              <View style={styles.categoryTag}>
                <Text variant="micro" color={colors.textMuted} style={{ letterSpacing: 0.4 }}>
                  {categoryTag}
                </Text>
              </View>
            ) : null}
          </View>
          {mission.description ? (
            <Text variant="caption" color={colors.textMuted}>{mission.description}</Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text variant="caption" color={colors.textSecondary}>+{mission.xpReward} XP</Text>
          <CoinGlyph size={10} />
          <Text variant="caption" color={colors.textSecondary}>{mission.coinReward}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <ProgressBar progress={ratio} height={2} />
        </View>
        <Text variant="caption" color={colors.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
          {mission.progress}/{mission.target}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {mission.claimedAt ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Check size={13} color={colors.textMuted} />
            <Text variant="caption" color={colors.textMuted}>Resgatada</Text>
          </View>
        ) : mission.completedAt ? (
          <Button label="Resgatar" size="sm" onPress={onClaim} />
        ) : state === 'expired' ? (
          <Text variant="caption" color={colors.textMuted}>Expirada · sem penalidade</Text>
        ) : isManual ? (
          <Button label="Marcar como feita" size="sm" variant="secondary" onPress={onComplete} />
        ) : (
          <Text variant="caption" color={colors.textMuted}>Em andamento</Text>
        )}
      </View>
    </View>
  );
}

export default function MissionsScreen() {
  const router = useRouter();
  const missions = useEconomyStore((state) => state.missions);
  const coinBalance = useEconomyStore((state) => state.economy.coins);
  const customBranches = useEconomyStore((state) => state.customBranches);
  const ensureMissions = useEconomyStore((state) => state.ensureMissions);
  const claimMission = useEconomyStore((state) => state.claimMission);
  const completeManualMission = useEconomyStore((state) => state.completeManualMission);
  const startChallenge = useEconomyStore((state) => state.startChallenge);
  const createCustomMission = useEconomyStore((state) => state.createCustomMission);
  const showToast = useUiStore((state) => state.showToast);

  const [tab, setTab] = useState<MissionTabId>('daily');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [horizon, setHorizon] = useState<'personal' | 'long_term'>('personal');
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [target, setTarget] = useState(1);

  useEffect(() => {
    ensureMissions();
    void syncEconomy();
  }, [ensureMissions]);

  const categoryOptions = useMemo(
    () => [
      ...KNOWLEDGE_TREE.map((branch) => ({ id: branch.id, label: branch.label })),
      ...customBranches.map((branch) => ({ id: branch.id, label: branch.label })),
    ],
    [customBranches],
  );

  const grouped = useMemo(() => {
    const active = missions.filter((mission) => !mission.claimedAt);
    return {
      daily: active.filter(
        (mission) =>
          mission.kind === 'daily' ||
          mission.kind === 'custom' ||
          mission.kind === 'video' ||
          mission.kind === 'ai',
      ),
      weekly: active.filter((mission) => mission.kind === 'weekly' && mission.metric !== 'project'),
      challenges: active.filter(
        (mission) =>
          mission.kind === 'challenge' &&
          mission.metric !== 'project' &&
          !mission.id.startsWith('mission-challenge-custom'),
      ),
      projects: active.filter(
        (mission) =>
          mission.metric === 'project' || mission.id.startsWith('mission-challenge-custom'),
      ),
      done: missions.filter((mission) => Boolean(mission.claimedAt)),
    };
  }, [missions]);

  const list = grouped[tab] ?? [];

  const claim = (mission: Mission) => {
    const outcome = claimMission(mission.id);
    if (outcome.ok && outcome.granted) {
      showToast(`+${outcome.granted.xp} XP · +${outcome.granted.coins} moedas`, 'reward');
    } else {
      showToast(outcome.message ?? 'Não foi possível resgatar.', 'error');
    }
  };

  const openCreator = (defaultHorizon: 'personal' | 'long_term' = 'personal') => {
    setHorizon(defaultHorizon);
    setSheetOpen(true);
  };

  const handleCreateMission = () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      showToast('Dê um título à sua missão.', 'error');
      return;
    }
    createCustomMission({
      title: trimmedTitle,
      description: description.trim() || 'Prática intencional registrada no MIND.',
      ...(categoryId ? { categoryId } : {}),
      target,
      horizon,
    });
    setTitle('');
    setDescription('');
    setCategoryId(undefined);
    setTarget(1);
    setSheetOpen(false);
    setTab(horizon === 'long_term' ? 'projects' : 'daily');
    showToast(horizon === 'long_term' ? 'Projeto criado.' : 'Missão criada.', 'reward');
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            onPress={() => openCreator(tab === 'projects' ? 'long_term' : 'personal')}
            accessibilityRole="button"
            accessibilityLabel="Nova missão"
            style={({ pressed }) => [styles.newButton, { opacity: pressed ? 0.72 : 1 }]}
          >
            <Plus size={13} color={colors.text} strokeWidth={1.7} />
            <Text variant="caption" style={{ fontFamily: fonts.medium }}>Nova missão</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <CoinGlyph size={12} />
            <Text variant="caption" color={colors.textSecondary} style={{ fontVariant: ['tabular-nums'] }}>
              {coinBalance}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ marginTop: 8, gap: 6 }}>
        <Text variant="title">Missões</Text>
        <Text variant="small" color={colors.textMuted}>Pratique e aplique seu conhecimento.</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: 16 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {TABS.map((item) => (
          <Chip
            key={item.id}
            label={item.label}
            selected={tab === item.id}
            onPress={() => setTab(item.id)}
          />
        ))}
      </ScrollView>

      {tab === 'challenges' ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          {CHALLENGES.map((challenge) => {
            const active = missions.some(
              (mission) => mission.id.startsWith(`mission-challenge-${challenge.id}-`) && !mission.claimedAt,
            );
            return (
              <View
                key={challenge.id}
                style={{
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: radius.md,
                  padding: 14,
                  gap: 6,
                  backgroundColor: colors.surface,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="bodyStrong">{challenge.title}</Text>
                  <Text variant="caption" color={colors.textMuted}>{challenge.theme}</Text>
                </View>
                <Text variant="caption" color={colors.textMuted}>{challenge.description}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text variant="caption" color={colors.textSecondary}>+{challenge.xpReward} XP ·</Text>
                    <CoinGlyph size={10} />
                    <Text variant="caption" color={colors.textSecondary}>{challenge.coinReward}</Text>
                  </View>
                  <Button
                    label={active ? 'Ativo' : 'Começar'}
                    size="sm"
                    variant={active ? 'ghost' : 'secondary'}
                    disabled={active}
                    onPress={() => {
                      startChallenge(challenge.id);
                      setTab('challenges');
                    }}
                  />
                </View>
              </View>
            );
          })}
          {grouped.challenges.map((mission) => (
            <MissionRow
              key={mission.id}
              mission={mission}
              categoryTag={resolveCategoryTag(mission, customBranches)}
              onClaim={() => claim(mission)}
              onComplete={() => completeManualMission(mission.id)}
            />
          ))}
        </View>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Swords size={22} color={colors.textMuted} strokeWidth={1.4} />}
          title={
            tab === 'done'
              ? 'Nada resgatado ainda'
              : tab === 'projects'
                ? 'Sem projetos ativos'
                : 'Sem missões nesta aba'
          }
          description={
            tab === 'done'
              ? 'As recompensas que você resgatar aparecem aqui.'
              : tab === 'projects'
                ? 'Crie um projeto de longo prazo para transformar estudo em entrega concreta.'
                : 'As missões se renovam sem cobrança. Descansar não tira nada.'
          }
          action={
            tab === 'projects' ? (
              <Button
                label="Novo projeto"
                size="sm"
                variant="secondary"
                onPress={() => openCreator('long_term')}
              />
            ) : undefined
          }
        />
      ) : (
        <View style={{ marginTop: 8 }}>
          {list.map((mission) => (
            <MissionRow
              key={mission.id}
              mission={mission}
              categoryTag={resolveCategoryTag(mission, customBranches)}
              onClaim={() => claim(mission)}
              onComplete={() => completeManualMission(mission.id)}
            />
          ))}
        </View>
      )}

      <View style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text variant="caption" color={colors.textMuted}>
          Sem sequências obrigatórias. Sem punição por descansar.
        </Text>
      </View>

      <Pressable
        onPress={() => router.push('/shop')}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: space.xl,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          paddingTop: 14,
        }}
      >
        <Text variant="small">Ir para a loja</Text>
        <ChevronRight size={15} color={colors.textMuted} />
      </Pressable>

      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Nova missão">
        <View style={{ gap: 16 }}>
          <View style={{ gap: 8 }}>
            <Text variant="caption" color={colors.textMuted}>Horizonte</Text>
            <Segmented
              options={[
                { id: 'personal', label: 'Desafio pessoal' },
                { id: 'long_term', label: 'Projeto de longo prazo' },
              ]}
              value={horizon}
              onChange={(value) => setHorizon(value as 'personal' | 'long_term')}
            />
          </View>

          <Field
            label="Título"
            value={title}
            onChangeText={setTitle}
            placeholder={
              horizon === 'long_term'
                ? 'Ex.: Escrever um ensaio sobre estoicismo'
                : 'Ex.: Testar técnica de escuta ativa hoje'
            }
            maxLength={80}
          />

          <Field
            label="Descrição"
            value={description}
            onChangeText={setDescription}
            placeholder="O que conta como prática concluída?"
            multiline
            maxLength={240}
          />

          <View style={{ gap: 8 }}>
            <Text variant="caption" color={colors.textMuted}>Etapas até concluir (1 a 10)</Text>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => setTarget((prev) => Math.max(1, prev - 1))}
                accessibilityRole="button"
                accessibilityLabel="Diminuir etapas"
                style={({ pressed }) => [styles.stepBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Minus size={14} color={colors.text} />
              </Pressable>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                {target} {target === 1 ? 'etapa' : 'etapas'}
              </Text>
              <Pressable
                onPress={() => setTarget((prev) => Math.min(10, prev + 1))}
                accessibilityRole="button"
                accessibilityLabel="Aumentar etapas"
                style={({ pressed }) => [styles.stepBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Plus size={14} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="caption" color={colors.textMuted}>Área de conhecimento (opcional)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip
                label="Geral"
                selected={categoryId === undefined}
                onPress={() => setCategoryId(undefined)}
              />
              {categoryOptions.map((option) => (
                <Chip
                  key={option.id}
                  label={option.label}
                  selected={categoryId === option.id}
                  onPress={() =>
                    setCategoryId((prev) => (prev === option.id ? undefined : option.id))
                  }
                />
              ))}
            </View>
          </View>

          <Button label="Criar missão" fullWidth onPress={handleCreateMission} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = {
  newButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  categoryTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.black,
    paddingHorizontal: 12,
    height: 44,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
