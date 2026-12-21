import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  CHALLENGES,
  DEFAULT_ECONOMY_CONFIG,
  KNOWLEDGE_TREE,
  advanceMission,
  computeAllKnowledgeLevels,
  createEconomyState,
  creditGrant,
  creditReward,
  generateDailyMissions,
  generateWeeklyMissions,
  isWatchActivity,
  isYoutubeRestrictedActivity,
  levelFromXp,
  levelLabel,
  spendCoins,
  titleForLevel,
  type CustomKnowledgeBranch,
  type EconomyErrorReason,
  type EconomyState,
  type EquipmentSlot,
  type EvolutionEvent,
  type InventoryEntry,
  type KnowledgeNode,
  type LearningEvidence,
  type LearningEvidenceKind,
  type LedgerEntry,
  type Mission,
  type MissionEvent,
  type MissionMetric,
  type PersonalReward,
  type PracticalApplication,
  type RewardActivity,
  type RewardEvent,
  type RewardEvidence,
  type RewardRedemption,
} from '@mind/core';
import { mindStorage } from '@/data/local/storage';
import { todayKey, uid, weekKey } from '@/lib/format';
import { DEFAULT_PERSONAL_REWARDS, EGG_BY_ID, PET_BY_ID } from '@/data/demo/rpg';
import {
  pushIndependentReward,
  pushKnowledgeEvidence,
  pushMissionClaim,
  pushShopPurchase,
} from '@/services/syncBridge';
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
  applications: PracticalApplication[];
  customBranches: CustomKnowledgeBranch[];
  customSubcategories: Record<string, KnowledgeNode[]>;
  evolutionHistory: EvolutionEvent[];
  petStyles: Record<string, string>;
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
  createCustomMission: (input: {
    title: string;
    description: string;
    categoryId?: string;
    target?: number;
    horizon: 'personal' | 'long_term';
  }) => Mission;
  completeManualMission: (missionId: string) => void;
  purchase: (input: PurchaseInput) => PurchaseOutcome;
  hatchEgg: (eggItemId: string) => { ok: boolean; petId?: string; message?: string };
  redeemPersonalReward: (rewardId: string) => PurchaseOutcome;
  addPersonalReward: (title: string, costCoins: number) => void;
  removePersonalReward: (rewardId: string) => void;
  equipItem: (itemId: string, slot: EquipmentSlot) => void;
  unequipSlot: (slot: EquipmentSlot) => void;
  activatePet: (petId: string) => void;
  deactivatePet: () => void;
  setPetStyle: (petId: string, styleId: string) => void;
  addEvidence: (categoryId: string, kind: LearningEvidenceKind, sourceId: string) => void;
  logApplication: (input: {
    title: string;
    categoryId: string;
    subcategoryId?: string;
    description: string;
    result: string;
    date?: string;
    relatedContentId?: string;
    relatedContentTitle?: string;
  }) => { application: PracticalApplication; awardOutcome: AwardOutcome };
  removeApplication: (id: string) => void;
  addCustomCategory: (label: string, description: string) => CustomKnowledgeBranch;
  removeCustomCategory: (id: string) => void;
  addCustomSubcategory: (categoryId: string, title: string, summary: string) => KnowledgeNode;
  removeCustomSubcategory: (categoryId: string, nodeId: string) => void;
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

function capHistory(events: EvolutionEvent[]): EvolutionEvent[] {
  return events.slice(0, 300);
}

function advanceAll(missions: Mission[], event: MissionEvent): Mission[] {
  return missions.map((mission) => advanceMission(mission, event).mission);
}

function branchLabelFor(categoryId: string, customBranches: readonly CustomKnowledgeBranch[]): string {
  return (
    KNOWLEDGE_TREE.find((branch) => branch.id === categoryId)?.label ??
    customBranches.find((branch) => branch.id === categoryId)?.label ??
    categoryId
  );
}

function branchLevelFor(
  evidence: readonly LearningEvidence[],
  customBranches: readonly CustomKnowledgeBranch[],
  categoryId: string,
  now: string,
): number {
  const levels = computeAllKnowledgeLevels(evidence, customBranches, now);
  return levels.find((item) => item.categoryId === categoryId)?.level ?? 1;
}

function buildProgressionEvents(params: {
  prevXp: number;
  nextXp: number;
  categoryId?: string;
  prevEvidence: readonly LearningEvidence[];
  nextEvidence: readonly LearningEvidence[];
  customBranches: readonly CustomKnowledgeBranch[];
  occurredAt: string;
}): { events: EvolutionEvent[]; newTitle?: string } {
  const events: EvolutionEvent[] = [];
  const prevLevel = levelFromXp(params.prevXp).level;
  const nextLevel = levelFromXp(params.nextXp).level;
  const prevTitle = titleForLevel(prevLevel);
  const nextTitle = titleForLevel(nextLevel);

  if (nextLevel > prevLevel) {
    events.push({
      id: uid('evo'),
      kind: 'level_up',
      title: `Nível ${nextLevel}`,
      subtitle: `Você alcançou o nível ${nextLevel}.`,
      level: nextLevel,
      occurredAt: params.occurredAt,
    });
  }

  if (nextTitle !== prevTitle) {
    events.push({
      id: uid('evo'),
      kind: 'title_unlocked',
      title: nextTitle,
      subtitle: `Novo título desbloqueado: ${nextTitle}.`,
      level: nextLevel,
      occurredAt: params.occurredAt,
    });
  }

  if (params.categoryId) {
    const prevBranch = branchLevelFor(params.prevEvidence, params.customBranches, params.categoryId, params.occurredAt);
    const nextBranch = branchLevelFor(params.nextEvidence, params.customBranches, params.categoryId, params.occurredAt);
    if (nextBranch > prevBranch) {
      const label = branchLabelFor(params.categoryId, params.customBranches);
      events.push({
        id: uid('evo'),
        kind: 'branch_level_up',
        title: `${label} · Nível ${nextBranch}`,
        subtitle: `${levelLabel(nextBranch)} em ${label}.`,
        level: nextBranch,
        categoryId: params.categoryId,
        occurredAt: params.occurredAt,
      });
    }
  }

  return {
    events,
    ...(nextLevel > prevLevel ? { newTitle: nextTitle } : {}),
  };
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
      applications: [],
      customBranches: [],
      customSubcategories: {},
      evolutionHistory: [],
      petStyles: {},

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

        const prevXp = get().economy.xp;
        const prevEvidence = get().evidence;
        const nextEvidence = [...evidence, ...prevEvidence];

        const metric = MISSION_METRIC_BY_ACTIVITY[input.activity];
        const missions = metric
          ? advanceAll(get().missions, {
              metric,
              amount: 1,
              ...(input.categoryId ? { categoryId: input.categoryId } : {}),
              occurredAt,
            })
          : get().missions;

        const { events: progressionEvents, newTitle } = buildProgressionEvents({
          prevXp,
          nextXp: result.state.xp,
          ...(input.categoryId ? { categoryId: input.categoryId } : {}),
          prevEvidence,
          nextEvidence,
          customBranches: get().customBranches,
          occurredAt,
        });

        set({
          economy: result.state,
          ledger: capLedger([...ledger, ...get().ledger]),
          evidence: nextEvidence,
          missions,
          evolutionHistory: capHistory([...progressionEvents, ...get().evolutionHistory]),
        });

        if (newTitle) {
          useProfileStore.getState().setTitle(newTitle);
        }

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
        const prevXp = get().economy.xp;
        const grant = creditGrant(get().economy, {
          key: `mission:${mission.id}`,
          xp: mission.xpReward,
          coins: mission.coinReward,
          occurredAt,
        });
        if (!grant.ok) return { ok: false, message: 'Esta recompensa já foi resgatada.' };

        const { events: progressionEvents, newTitle } = buildProgressionEvents({
          prevXp,
          nextXp: grant.state.xp,
          prevEvidence: get().evidence,
          nextEvidence: get().evidence,
          customBranches: get().customBranches,
          occurredAt,
        });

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
          evolutionHistory: capHistory([...progressionEvents, ...get().evolutionHistory]),
        });
        if (newTitle) {
          useProfileStore.getState().setTitle(newTitle);
        }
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

      createCustomMission: (input) => {
        const isLongTerm = input.horizon === 'long_term';
        const mission: Mission = {
          id: uid(isLongTerm ? 'mission-challenge-custom' : 'mission-custom'),
          title: input.title.trim(),
          description: input.description.trim(),
          kind: isLongTerm ? 'challenge' : 'custom',
          metric: isLongTerm ? 'project' : 'apply',
          target: Math.max(1, Math.round(input.target ?? 1)),
          progress: 0,
          xpReward: isLongTerm ? 80 : 35,
          coinReward: isLongTerm ? 40 : 15,
          createdAt: new Date().toISOString(),
          progressContexts: input.categoryId ? [input.categoryId] : [],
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
        if (
          input.kind !== 'potion' &&
          get().inventory.some((entry) => entry.itemId === input.itemId && entry.quantity > 0)
        ) {
          return { ok: false, message: 'Você já possui este item.' };
        }
        const purchaseKey =
          input.kind === 'potion' || input.kind === 'egg' ? `${input.itemId}:${Date.now()}` : input.itemId;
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
        void pushShopPurchase(
          { itemId: input.itemId, kind: input.kind, cost: input.cost, name: input.name },
          (balance) => get().applyRemoteBalance(balance),
        );
        return { ok: true };
      },

      hatchEgg: (eggItemId) => {
        const eggEntry = get().inventory.find(
          (entry) => entry.itemId === eggItemId && entry.kind === 'egg' && entry.quantity > 0,
        );
        if (!eggEntry) return { ok: false, message: 'Você não possui este ovo.' };

        const eggDef = EGG_BY_ID[eggItemId];
        if (!eggDef) return { ok: false, message: 'Ovo não encontrado.' };

        const nowIso = new Date().toISOString();
        const petId = eggDef.hatchesIntoPetId;
        const petDef = PET_BY_ID[petId];
        const ownsPet = get().inventory.some((entry) => entry.itemId === petId && entry.kind === 'pet');

        const remainingInventory = get()
          .inventory.map((entry) =>
            entry.itemId === eggItemId ? { ...entry, quantity: entry.quantity - 1 } : entry,
          )
          .filter((entry) => entry.quantity > 0);

        if (ownsPet) {
          const bonusCoins = Math.max(10, Math.round(eggDef.priceCoins * 0.5));
          const grant = creditGrant(get().economy, {
            key: `hatch-dup:${eggItemId}:${Date.now()}`,
            xp: 0,
            coins: bonusCoins,
            occurredAt: nowIso,
          });
          const nextEconomy = grant.ok ? grant.state : get().economy;
          set({
            economy: nextEconomy,
            inventory: remainingInventory,
            ledger: grant.ok
              ? capLedger([
                  ...makeLedger(nextEconomy, {
                    xp: 0,
                    coins: bonusCoins,
                    source: 'admin_adjustment',
                    sourceId: `hatch:${eggItemId}`,
                    createdAt: nowIso,
                  }),
                  ...get().ledger,
                ])
              : get().ledger,
          });
          return {
            ok: true,
            petId,
            message: `Você já possui ${petDef?.name ?? 'este mascote'}. Convertido em +${bonusCoins} moedas.`,
          };
        }

        const hatchedEntry: InventoryEntry = {
          itemId: petId,
          kind: 'pet',
          quantity: 1,
          acquiredAt: nowIso,
          equipped: false,
        };
        const event: EvolutionEvent = {
          id: uid('evo'),
          kind: 'achievement',
          title: `${petDef?.name ?? petId} nasceu`,
          subtitle: `Chocado de ${eggDef.name}.`,
          occurredAt: nowIso,
        };
        set({
          inventory: [hatchedEntry, ...remainingInventory],
          evolutionHistory: capHistory([event, ...get().evolutionHistory]),
        });
        return { ok: true, petId, message: `${petDef?.name ?? 'Mascote'} nasceu!` };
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

      unequipSlot: (slot) => {
        set({
          inventory: get().inventory.map((entry) => {
            if (entry.kind !== 'equipment' || entry.slot !== slot) return entry;
            return { ...entry, equipped: false };
          }),
        });
        useProfileStore.getState().equip(slot, undefined);
      },

      activatePet: (petId) => {
        set({
          inventory: get().inventory.map((entry) =>
            entry.kind === 'pet' ? { ...entry, equipped: entry.itemId === petId } : entry,
          ),
        });
        useProfileStore.getState().setActivePet(petId);
      },

      deactivatePet: () => {
        set({
          inventory: get().inventory.map((entry) =>
            entry.kind === 'pet' ? { ...entry, equipped: false } : entry,
          ),
        });
        useProfileStore.getState().setActivePet(undefined);
      },

      setPetStyle: (petId, styleId) => {
        set({
          petStyles: {
            ...get().petStyles,
            [petId]: styleId,
          },
        });
      },

      addEvidence: (categoryId, kind, sourceId) => {
        const occurredAt = new Date().toISOString();
        const prevEvidence = get().evidence;
        const nextEvidence: LearningEvidence[] = [
          { id: uid('evidence'), categoryId, kind, sourceId, createdAt: occurredAt },
          ...prevEvidence,
        ];
        const { events: progressionEvents } = buildProgressionEvents({
          prevXp: get().economy.xp,
          nextXp: get().economy.xp,
          categoryId,
          prevEvidence,
          nextEvidence,
          customBranches: get().customBranches,
          occurredAt,
        });
        set({
          evidence: nextEvidence,
          evolutionHistory: capHistory([...progressionEvents, ...get().evolutionHistory]),
        });
      },

      logApplication: (input) => {
        const nowIso = new Date().toISOString();
        const application: PracticalApplication = {
          id: uid('app'),
          title: input.title.trim(),
          categoryId: input.categoryId,
          ...(input.subcategoryId ? { subcategoryId: input.subcategoryId } : {}),
          description: input.description.trim(),
          result: input.result.trim(),
          date: input.date ?? nowIso,
          ...(input.relatedContentId ? { relatedContentId: input.relatedContentId } : {}),
          ...(input.relatedContentTitle ? { relatedContentTitle: input.relatedContentTitle } : {}),
          createdAt: nowIso,
        };

        set({ applications: [application, ...get().applications] });

        const awardOutcome = get().award({
          activity: 'apply',
          contentId: application.id,
          categoryId: input.categoryId,
          occurredAt: nowIso,
        });

        const hasEvidence = get().evidence.some(
          (item) => item.kind === 'application' && item.sourceId === application.id,
        );
        if (!hasEvidence) {
          get().addEvidence(input.categoryId, 'application', application.id);
        }

        const appEvent: EvolutionEvent = {
          id: uid('evo'),
          kind: 'application',
          title: application.title,
          subtitle: application.result || application.description,
          categoryId: application.categoryId,
          occurredAt: nowIso,
        };
        set({
          evolutionHistory: capHistory([appEvent, ...get().evolutionHistory]),
        });

        void pushKnowledgeEvidence(input.categoryId, 'application', application.id);

        return { application, awardOutcome };
      },

      removeApplication: (id) => {
        set({ applications: get().applications.filter((item) => item.id !== id) });
      },

      addCustomCategory: (label, description) => {
        const trimmedLabel = label.trim();
        const slug =
          trimmedLabel
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'area';
        const branch: CustomKnowledgeBranch = {
          id: uid(`custom-${slug}`),
          label: trimmedLabel,
          description: description.trim(),
          nodes: [],
          isCustom: true,
          createdAt: new Date().toISOString(),
        };
        set({ customBranches: [...get().customBranches, branch] });
        return branch;
      },

      removeCustomCategory: (id) => {
        const nextSubs = { ...get().customSubcategories };
        delete nextSubs[id];
        set({
          customBranches: get().customBranches.filter((branch) => branch.id !== id),
          customSubcategories: nextSubs,
        });
      },

      addCustomSubcategory: (categoryId, title, summary) => {
        const node: KnowledgeNode = {
          id: uid(`sub-${categoryId}`),
          title: title.trim(),
          summary: summary.trim(),
        };
        const existing = get().customSubcategories[categoryId] ?? [];
        set({
          customSubcategories: {
            ...get().customSubcategories,
            [categoryId]: [...existing, node],
          },
        });
        return node;
      },

      removeCustomSubcategory: (categoryId, nodeId) => {
        const existing = get().customSubcategories[categoryId] ?? [];
        set({
          customSubcategories: {
            ...get().customSubcategories,
            [categoryId]: existing.filter((node) => node.id !== nodeId),
          },
        });
      },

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
          applications: [],
          customBranches: [],
          customSubcategories: {},
          evolutionHistory: [],
          petStyles: {},
        }),
    }),
    {
      name: 'mind.economy',
      storage: mindStorage,
      version: 1,
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<EconomyStore>;
        return {
          ...currentState,
          ...persisted,
          applications: persisted.applications ?? currentState.applications,
          customBranches: persisted.customBranches ?? currentState.customBranches,
          customSubcategories: persisted.customSubcategories ?? currentState.customSubcategories,
          evolutionHistory: persisted.evolutionHistory ?? currentState.evolutionHistory,
          petStyles: persisted.petStyles ?? currentState.petStyles,
        };
      },
    },
  ),
);
