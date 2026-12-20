import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_ECONOMY_CONFIG,
  advanceMission,
  createEconomyState,
  creditGrant,
  creditReward,
  generateDailyMissions,
  generateWeeklyMissions,
  isWatchActivity,
  isYoutubeRestrictedActivity,
  spendCoins,
  type EconomyErrorReason,
  type EconomyState,
  type EquipmentSlot,
  type InventoryEntry,
  type LearningEvidence,
  type LearningEvidenceKind,
  type LedgerEntry,
  type Mission,
  type MissionEvent,
  type MissionMetric,
  type PersonalReward,
  type RewardActivity,
  type RewardEvent,
  type RewardEvidence,
  type RewardRedemption,
} from '@mind/core';
import { mindStorage } from '@/data/local/storage';
import { todayKey, uid, weekKey } from '@/lib/format';
import { DEFAULT_PERSONAL_REWARDS } from '@/data/demo/rpg';
import { CHALLENGES } from '@mind/core';
import { pushIndependentReward, pushMissionClaim } from '@/services/syncBridge';
import { useProfileStore } from './profile';

const LOCAL_USER = 'local';

export interface AwardInput {
  activity: RewardActivity;
  contentId?: string;
  categoryId?: string;
  evidence?: RewardEvidence;
  occurredAt?: string;
}

export interface AwardOutcome {
  ok: boolean;
  granted?: { xp: number; coins: number };
  reason?: EconomyErrorReason;
  message?: string;
  clipped?: boolean;
}

export interface PurchaseInput {
  itemId: string;
  name: string;
  cost: number;
  kind: InventoryEntry['kind'];
  slot?: EquipmentSlot;
}

export interface PurchaseOutcome {
  ok: boolean;
  message?: string;
}

interface MissionPeriods {
  daily: string;
  weekly: string;
}

interface EconomyStore {
  economy: EconomyState;
  ledger: LedgerEntry[];
  inventory: InventoryEntry[];
  redeemed: RewardRedemption[];
  personalRewards: PersonalReward[];
  missions: Mission[];
  evidence: LearningEvidence[];
  periods: MissionPeriods;
  ensureMissions: (now?: Date) => void;
  award: (input: AwardInput) => AwardOutcome;
  claimMission: (missionId: string) => AwardOutcome;
  startChallenge: (challengeId: string) => void;
  createMissionFromSuggestion: (input: {
    title: string;
    description: string;
    minutes: number;
    videoId?: string;
    categoryId?: string;
  }) => Mission;
  completeManualMission: (missionId: string) => void;
  purchase: (input: PurchaseInput) => PurchaseOutcome;
  redeemPersonalReward: (rewardId: string) => PurchaseOutcome;
  addPersonalReward: (title: string, costCoins: number) => void;
  removePersonalReward: (rewardId: string) => void;
  equipItem: (itemId: string, slot: EquipmentSlot) => void;
  activatePet: (petId: string) => void;
  addEvidence: (categoryId: string, kind: LearningEvidenceKind, sourceId: string) => void;
  applyRemoteBalance: (balance: { xp: number; coins: number }) => void;
  reconcileRemoteEconomy: (data: {
    xp: number;
    coins: number;
    ledger?: LedgerEntry[];
    missions?: Mission[];
  }) => void;
  resetEconomy: () => void;
}

const EVIDENCE_BY_ACTIVITY: Partial<Record<RewardActivity, LearningEvidenceKind>> = {
  note: 'note',
  mindmap: 'concept',
  quiz: 'quiz',
  apply: 'application',
  project: 'project',
};

const MISSION_METRIC_BY_ACTIVITY: Partial<Record<RewardActivity, MissionMetric>> = {
  note: 'note',
  mindmap: 'mindmap',
  quiz: 'quiz',
  apply: 'apply',
  project: 'project',
};

function initialRewards(): PersonalReward[] {
  return DEFAULT_PERSONAL_REWARDS.map((reward) => ({
    id: reward.id,
    userId: LOCAL_USER,
    title: reward.title,
    costCoins: reward.costCoins,
    icon: reward.icon,
    createdAt: new Date().toISOString(),
  }));
}

function makeLedger(
  state: EconomyState,
  input: { xp: number; coins: number; source: LedgerEntry['source']; sourceId: string; createdAt: string },
): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  if (input.xp !== 0) {
    entries.push({
      id: uid('ledger'),
      userId: LOCAL_USER,
      currency: 'xp',
      amount: input.xp,
      source: input.source,
      sourceId: input.sourceId,
      balanceAfter: state.xp,
      createdAt: input.createdAt,
    });
  }
  if (input.coins !== 0) {
    entries.push({
      id: uid('ledger'),
      userId: LOCAL_USER,
      currency: 'coins',
      amount: input.coins,
      source: input.source,
      sourceId: input.sourceId,
      balanceAfter: state.coins,
      createdAt: input.createdAt,
    });
  }
  return entries;
}

function capLedger(entries: LedgerEntry[]): LedgerEntry[] {
  return entries.slice(0, 600);
}

function advanceAll(missions: Mission[], event: MissionEvent): Mission[] {
  return missions.map((mission) => advanceMission(mission, event).mission);
}

export const useEconomyStore = create<EconomyStore>()(
  persist(
    (set, get) => ({
      economy: createEconomyState({ coins: DEFAULT_ECONOMY_CONFIG.signupBonus.coins }),
      ledger: [],
      inventory: [],
      redeemed: [],
      personalRewards: initialRewards(),
      missions: [],
      evidence: [],
      periods: { daily: '', weekly: '' },

      ensureMissions: (now = new Date()) => {
        const daily = todayKey(now);
        const weekly = weekKey(now);
        if (get().periods.daily === daily && get().periods.weekly === weekly) return;
        const nowIso = now.toISOString();
        const fresh = [
          ...(get().periods.daily === daily
            ? []
            : generateDailyMissions({ userId: LOCAL_USER, periodKey: daily, now: nowIso })),
          ...(get().periods.weekly === weekly
            ? []
            : generateWeeklyMissions({ userId: LOCAL_USER, periodKey: weekly, now: nowIso })),
        ];
        const existingIds = new Set(get().missions.map((mission) => mission.id));
        set({
          missions: [...get().missions, ...fresh.filter((mission) => !existingIds.has(mission.id))],
          periods: { daily, weekly },
        });
      },

      award: (input) => {
        if (isWatchActivity(input.activity) || isYoutubeRestrictedActivity(String(input.activity))) {
          return {
            ok: false,
            reason: 'youtube_policy_restricted',
            message:
              'Pelas políticas do YouTube, assistir ou interagir com vídeos não gera XP nem moedas. Conclua anotações, mapas mentais, quizzes, ações práticas ou missões pessoais do MIND.',
          };
        }
        const occurredAt = input.occurredAt ?? new Date().toISOString();
        const event: RewardEvent = {
          id: uid('reward'),
          activity: input.activity,
          occurredAt,
          ...(input.contentId ? { contentId: input.contentId } : {}),
          ...(input.evidence ? { evidence: input.evidence } : {}),
        };
        const result = creditReward(get().economy, event, DEFAULT_ECONOMY_CONFIG);
        if (!result.ok) return { ok: false, reason: result.reason, message: result.message };

        const ledger = makeLedger(result.state, {
          xp: result.granted.xp,
          coins: result.granted.coins,
          source: input.activity,
          sourceId: input.contentId ?? event.id,
          createdAt: occurredAt,
        });

        const evidenceKind = EVIDENCE_BY_ACTIVITY[input.activity];
        const evidence: LearningEvidence[] =
          evidenceKind && input.categoryId
            ? [
                {
                  id: uid('evidence'),
                  categoryId: input.categoryId,
                  kind: evidenceKind,
                  sourceId: input.contentId ?? event.id,
                  createdAt: occurredAt,
                },
              ]
            : [];

        const metric = MISSION_METRIC_BY_ACTIVITY[input.activity];
        const missions = metric
          ? advanceAll(get().missions, {
              metric,
              amount: 1,
              ...(input.categoryId ? { categoryId: input.categoryId } : {}),
              occurredAt,
            })
          : get().missions;

        set({
          economy: result.state,
          ledger: capLedger([...ledger, ...get().ledger]),
          evidence: [...evidence, ...get().evidence],
          missions,
        });

        if (input.contentId) {
          void pushIndependentReward(input.activity, input.contentId, (balance) =>
            get().applyRemoteBalance(balance),
          );
        }

        return {
          ok: true,
          granted: result.granted,
          clipped: result.clipped,
        };
      },

      claimMission: (missionId) => {
        const mission = get().missions.find((item) => item.id === missionId);
        if (!mission) return { ok: false, message: 'Missão não encontrada.' };
        if (!mission.completedAt) return { ok: false, message: 'Conclua a missão primeiro.' };
        if (mission.claimedAt) return { ok: false, message: 'Recompensa já resgatada.' };

        const occurredAt = new Date().toISOString();
        const grant = creditGrant(get().economy, {
          key: `mission:${mission.id}`,
          xp: mission.xpReward,
          coins: mission.coinReward,
          occurredAt,
        });
        if (!grant.ok) return { ok: false, message: 'Esta recompensa já foi resgatada.' };

        set({
          economy: grant.state,
          missions: get().missions.map((item) =>
            item.id === missionId ? { ...item, claimedAt: occurredAt } : item,
          ),
          ledger: capLedger([
            ...makeLedger(grant.state, {
              xp: grant.granted.xp,
              coins: grant.granted.coins,
              source: 'mission',
              sourceId: mission.id,
              createdAt: occurredAt,
            }),
            ...get().ledger,
          ]),
        });
        void pushMissionClaim(missionId, (balance) => get().applyRemoteBalance(balance));
        return { ok: true, granted: grant.granted };
      },

      startChallenge: (challengeId) => {
        const definition = CHALLENGES.find((challenge) => challenge.id === challengeId);
        if (!definition) return;
        const exists = get().missions.some((mission) => mission.id.startsWith(`mission-challenge-${challengeId}-`));
        if (exists) return;
        const now = new Date();
        const expires = new Date(now.getTime() + 30 * 86_400_000).toISOString();
        const mission: Mission = {
          id: `mission-challenge-${challengeId}-${now.getTime()}`,
          title: definition.title,
          description: definition.description,
          kind: 'challenge',
          metric: definition.metric,
          target: definition.target,
          progress: 0,
          xpReward: definition.xpReward,
          coinReward: definition.coinReward,
          expiresAt: expires,
          createdAt: now.toISOString(),
          progressContexts: [],
        };
        set({ missions: [...get().missions, mission] });
      },

      createMissionFromSuggestion: (input) => {
        const mission: Mission = {
          id: uid('mission-custom'),
          title: input.title,
          description: `${input.description} (${input.minutes} min)`,
          kind: 'video',
          metric: 'apply',
          target: 1,
          progress: 0,
          xpReward: 40,
          coinReward: 20,
          createdAt: new Date().toISOString(),
          ...(input.videoId ? { sourceVideoId: input.videoId } : {}),
          progressContexts: [],
        };
        set({ missions: [mission, ...get().missions] });
        return mission;
      },

      completeManualMission: (missionId) => {
        const now = new Date().toISOString();
        const missions = get().missions.map((mission) =>
          mission.id === missionId && !mission.completedAt
            ? { ...mission, progress: mission.target, completedAt: now }
            : mission,
        );
        set({ missions: advanceAll(missions, { metric: 'apply', amount: 1, occurredAt: now }) });
      },

      purchase: (input) => {
        const purchaseKey = input.kind === 'potion' ? `${input.itemId}:${Date.now()}` : input.itemId;
        const result = spendCoins(get().economy, input.cost, purchaseKey);
        if (!result.ok) {
          return {
            ok: false,
            message: result.reason === 'insufficient_coins' ? 'Moedas insuficientes.' : result.message,
          };
        }
        const existing = get().inventory.find((entry) => entry.itemId === input.itemId);
        const inventory = existing
          ? get().inventory.map((entry) =>
              entry.itemId === input.itemId ? { ...entry, quantity: entry.quantity + 1 } : entry,
            )
          : [
              {
                itemId: input.itemId,
                kind: input.kind,
                quantity: 1,
                acquiredAt: new Date().toISOString(),
                equipped: false,
                ...(input.slot ? { slot: input.slot } : {}),
              },
              ...get().inventory,
            ];
        set({
          economy: result.state,
          inventory,
          ledger: capLedger([
            ...makeLedger(result.state, {
              xp: 0,
              coins: -input.cost,
              source: 'purchase',
              sourceId: input.itemId,
              createdAt: new Date().toISOString(),
            }),
            ...get().ledger,
          ]),
        });
        return { ok: true };
      },

      redeemPersonalReward: (rewardId) => {
        const reward = get().personalRewards.find((item) => item.id === rewardId);
        if (!reward) return { ok: false, message: 'Recompensa não encontrada.' };
        const result = spendCoins(get().economy, reward.costCoins, `reward:${reward.id}:${Date.now()}`);
        if (!result.ok) return { ok: false, message: 'Moedas insuficientes.' };
        const redemption: RewardRedemption = {
          id: uid('redemption'),
          userId: LOCAL_USER,
          rewardId: reward.id,
          rewardTitle: reward.title,
          costCoins: reward.costCoins,
          redeemedAt: new Date().toISOString(),
        };
        set({
          economy: result.state,
          redeemed: [redemption, ...get().redeemed],
          ledger: capLedger([
            ...makeLedger(result.state, {
              xp: 0,
              coins: -reward.costCoins,
              source: 'redeem',
              sourceId: reward.id,
              createdAt: redemption.redeemedAt,
            }),
            ...get().ledger,
          ]),
        });
        return { ok: true };
      },

      addPersonalReward: (title, costCoins) =>
        set({
          personalRewards: [
            {
              id: uid('reward'),
              userId: LOCAL_USER,
              title: title.trim(),
              costCoins: Math.max(1, Math.round(costCoins)),
              icon: 'gift',
              createdAt: new Date().toISOString(),
            },
            ...get().personalRewards,
          ],
        }),

      removePersonalReward: (rewardId) =>
        set({ personalRewards: get().personalRewards.filter((reward) => reward.id !== rewardId) }),

      equipItem: (itemId, slot) => {
        set({
          inventory: get().inventory.map((entry) => {
            if (entry.kind !== 'equipment' || entry.slot !== slot) return entry;
            return { ...entry, equipped: entry.itemId === itemId };
          }),
        });
        useProfileStore.getState().equip(slot, itemId);
      },

      activatePet: (petId) => {
        set({
          inventory: get().inventory.map((entry) =>
            entry.kind === 'pet' ? { ...entry, equipped: entry.itemId === petId } : entry,
          ),
        });
        useProfileStore.getState().setActivePet(petId);
      },

      addEvidence: (categoryId, kind, sourceId) =>
        set({
          evidence: [
            { id: uid('evidence'), categoryId, kind, sourceId, createdAt: new Date().toISOString() },
            ...get().evidence,
          ],
        }),

      applyRemoteBalance: (balance) =>
        set((state) => ({
          economy: {
            ...state.economy,
            xp: balance.xp,
            coins: balance.coins,
          },
        })),

      reconcileRemoteEconomy: (data) =>
        set((state) => {
          const byId = new Map<string, LedgerEntry>();
          for (const entry of data.ledger ?? []) byId.set(entry.id, entry);
          for (const entry of state.ledger) {
            if (!byId.has(entry.id)) byId.set(entry.id, entry);
          }

          const missionById = new Map<string, Mission>();
          for (const m of state.missions) missionById.set(m.id, m);
          for (const m of data.missions ?? []) missionById.set(m.id, m);

          return {
            economy: {
              ...state.economy,
              xp: data.xp,
              coins: data.coins,
            },
            ledger: capLedger([...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
            missions: [...missionById.values()],
          };
        }),

      resetEconomy: () =>
        set({
          economy: createEconomyState({ coins: DEFAULT_ECONOMY_CONFIG.signupBonus.coins }),
          ledger: [],
          inventory: [],
          redeemed: [],
          missions: [],
          evidence: [],
          periods: { daily: '', weekly: '' },
        }),
    }),
    { name: 'mind.economy', storage: mindStorage, version: 1 },
  ),
);
