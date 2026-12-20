import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Swords } from 'lucide-react-native';
import { CHALLENGES, missionProgress, missionState, type Mission } from '@mind/core';
import { colors, fonts, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { CoinGlyph } from '@/components/ui/CoinPill';
import { EmptyState } from '@/components/ui/EmptyState';
import { useEconomyStore } from '@/state/economy';
import { useUiStore } from '@/state/ui';
import { syncEconomy } from '@/services/syncService';

const TABS = [
  { id: 'daily', label: 'Diárias' },
  { id: 'weekly', label: 'Semanais' },
  { id: 'challenges', label: 'Desafios' },
  { id: 'done', label: 'Concluídas' },
];

function MissionRow({
  mission,
  onClaim,
  onComplete,
}: {
  mission: Mission;
  onClaim: () => void;
  onComplete: () => void;
}) {
  const state = missionState(mission, new Date().toISOString());
  const ratio = missionProgress(mission);
  const isManual = mission.kind === 'custom' || mission.kind === 'video';
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="small" style={{ fontFamily: fonts.medium }}>{mission.title}</Text>
          <Text variant="caption" color={colors.textMuted}>{mission.description}</Text>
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
        <Text variant="caption" color={colors.textMuted}>{mission.progress}/{mission.target}</Text>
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
  const ensureMissions = useEconomyStore((state) => state.ensureMissions);
  const claimMission = useEconomyStore((state) => state.claimMission);
  const completeManualMission = useEconomyStore((state) => state.completeManualMission);
  const startChallenge = useEconomyStore((state) => state.startChallenge);
  const showToast = useUiStore((state) => state.showToast);
  const [tab, setTab] = useState('daily');

  useEffect(() => {
    ensureMissions();
    void syncEconomy();
  }, [ensureMissions]);

  const grouped = useMemo(() => {
    const active = missions.filter((mission) => !mission.claimedAt);
    return {
      daily: active.filter((mission) => mission.kind === 'daily' || mission.kind === 'custom' || mission.kind === 'video' || mission.kind === 'ai'),
      weekly: active.filter((mission) => mission.kind === 'weekly'),
      challenges: active.filter((mission) => mission.kind === 'challenge'),
      done: missions.filter((mission) => mission.claimedAt),
    };
  }, [missions]);

  const list = grouped[tab as keyof typeof grouped] ?? [];

  const claim = (mission: Mission) => {
    const outcome = claimMission(mission.id);
    if (outcome.ok && outcome.granted) {
      showToast(`+${outcome.granted.xp} XP · +${outcome.granted.coins} moedas`, 'reward');
    } else {
      showToast(outcome.message ?? 'Não foi possível resgatar.', 'error');
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <CoinGlyph size={12} />
          <Text variant="caption" color={colors.textSecondary}>{coinBalance}</Text>
        </View>
      </View>

      <View style={{ marginTop: 8, gap: 6 }}>
        <Text variant="title">Missões</Text>
        <Text variant="small" color={colors.textMuted}>Pratique e aplique seu conhecimento.</Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
        {TABS.map((item) => (
          <Chip key={item.id} label={item.label} selected={tab === item.id} onPress={() => setTab(item.id)} />
        ))}
      </View>

      {tab === 'challenges' ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          {CHALLENGES.map((challenge) => {
            const active = missions.some((mission) => mission.id.startsWith(`mission-challenge-${challenge.id}-`) && !mission.claimedAt);
            return (
              <View key={challenge.id} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 14, gap: 6, backgroundColor: colors.surface }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="bodyStrong">{challenge.title}</Text>
                  <Text variant="caption" color={colors.textMuted}>{challenge.theme}</Text>
                </View>
                <Text variant="caption" color={colors.textMuted}>{challenge.description}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <Text variant="caption" color={colors.textSecondary}>+{challenge.xpReward} XP · +{challenge.coinReward} moedas</Text>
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
              onClaim={() => claim(mission)}
              onComplete={() => completeManualMission(mission.id)}
            />
          ))}
        </View>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Swords size={22} color={colors.textMuted} strokeWidth={1.4} />}
          title={tab === 'done' ? 'Nada resgatado ainda' : 'Sem missões nesta aba'}
          description={tab === 'done' ? 'As recompensas que você resgatar aparecem aqui.' : 'As missões se renovam sem cobrança. Descansar não tira nada.'}
        />
      ) : (
        <View style={{ marginTop: 8 }}>
          {list.map((mission) => (
            <MissionRow
              key={mission.id}
              mission={mission}
              onClaim={() => claim(mission)}
              onComplete={() => completeManualMission(mission.id)}
            />
          ))}
        </View>
      )}

      <View style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text variant="caption" color={colors.textMuted}>Sem sequências obrigatórias. Sem punição por descansar.</Text>
      </View>

      <Pressable onPress={() => router.push('/shop')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 }}>
        <Text variant="small">Ir para a loja</Text>
        <ChevronRight size={15} color={colors.textMuted} />
      </Pressable>
    </Screen>
  );
}
