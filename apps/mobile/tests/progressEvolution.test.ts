import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));

vi.mock('expo-secure-store', () => {
  const secure = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => secure.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {
      secure.set(key, value);
    },
    deleteItemAsync: async (key: string) => {
      secure.delete(key);
    },
  };
});

vi.mock('expo-sqlite/kv-store', () => {
  const memory = new Map<string, string>();
  return {
    default: {
      getItemSync: (key: string) => memory.get(key) ?? null,
      setItemSync: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItemSync: (key: string) => memory.delete(key),
      removeItem: async (key: string) => {
        memory.delete(key);
      },
    },
  };
});

import {
  KNOWLEDGE_TREE,
  characterStageForLevel,
  computeAllKnowledgeLevels,
  titleForLevel,
  type RewardActivity,
} from '@mind/core';
import { useEconomyStore } from '@/state/economy';
import { useProfileStore } from '@/state/profile';

beforeEach(() => {
  useEconomyStore.getState().resetEconomy();
  useProfileStore.getState().resetProfile();
});

describe('titleForLevel & characterStageForLevel', () => {
  it('progresses titles and character stages accurately across milestone levels', () => {
    const expected = [
      { level: 1, title: 'Aprendiz', stage: 1 },
      { level: 3, title: 'Explorador', stage: 2 },
      { level: 5, title: 'Observador', stage: 2 },
      { level: 8, title: 'Pesquisador', stage: 3 },
      { level: 12, title: 'Estrategista', stage: 4 },
      { level: 16, title: 'Intelectual', stage: 4 },
      { level: 22, title: 'Mestre do Conhecimento', stage: 5 },
    ];

    for (const row of expected) {
      expect(titleForLevel(row.level)).toBe(row.title);
      expect(characterStageForLevel(row.level)).toBe(row.stage);
    }
  });
});

describe('computeAllKnowledgeLevels', () => {
  it('computes levels across built-in branches and custom categories', () => {
    const custom = useEconomyStore.getState().addCustomCategory('Neurociência Aplicada', 'Estudo prático de foco.');
    const now = new Date().toISOString();

    const baseline = computeAllKnowledgeLevels([], useEconomyStore.getState().customBranches, now);
    expect(baseline.length).toBe(KNOWLEDGE_TREE.length + 1);
    const customBaseline = baseline.find((item) => item.categoryId === custom.id);
    expect(customBaseline?.level).toBe(1);
    expect(customBaseline?.evidencePoints).toBe(0);

    useEconomyStore.getState().addEvidence(custom.id, 'application', 'app-1');
    useEconomyStore.getState().addEvidence(custom.id, 'application', 'app-2');

    const updated = computeAllKnowledgeLevels(
      useEconomyStore.getState().evidence,
      useEconomyStore.getState().customBranches,
      now,
    );
    const customUpdated = updated.find((item) => item.categoryId === custom.id);
    expect(customUpdated?.evidencePoints).toBe(10);
    expect(customUpdated?.level).toBe(2);
  });
});

describe('useEconomyStore progression & policy enforcement', () => {
  it('logApplication creates PracticalApplication, adds evidence, grants XP & coins, logs EvolutionEvent, and raises category level', () => {
    const initialCoins = useEconomyStore.getState().economy.coins;

    const first = useEconomyStore.getState().logApplication({
      title: 'Praticar escuta ativa',
      categoryId: 'communication',
      description: 'Ouvir sem interromper em reunião.',
      result: 'Alinhamento claro em 15 minutos.',
    });

    expect(first.awardOutcome.ok).toBe(true);
    expect(first.awardOutcome.granted).toEqual({ xp: 40, coins: 20 });

    const second = useEconomyStore.getState().logApplication({
      title: 'Estruturar feedback escrito',
      categoryId: 'communication',
      description: 'Usar contexto, observação e pedido.',
      result: 'Equipe aprovou proposta sem retrabalho.',
    });

    expect(second.awardOutcome.ok).toBe(true);

    const state = useEconomyStore.getState();
    expect(state.applications).toHaveLength(2);
    expect(state.applications[0]?.title).toBe('Estruturar feedback escrito');
    expect(state.economy.xp).toBe(80);
    expect(state.economy.coins).toBe(initialCoins + 40);

    const commEvidence = state.evidence.filter(
      (entry) => entry.categoryId === 'communication' && entry.kind === 'application',
    );
    expect(commEvidence).toHaveLength(2);

    const appEvents = state.evolutionHistory.filter((event) => event.kind === 'application');
    expect(appEvents).toHaveLength(2);

    const branchEvents = state.evolutionHistory.filter(
      (event) => event.kind === 'branch_level_up' && event.categoryId === 'communication',
    );
    expect(branchEvents.length).toBeGreaterThanOrEqual(1);

    const commLevel = computeAllKnowledgeLevels(
      state.evidence,
      state.customBranches,
      new Date().toISOString(),
    ).find((branch) => branch.categoryId === 'communication');
    expect(commLevel?.evidencePoints).toBe(10);
    expect(commLevel?.level).toBe(2);
  });

  it('strictly rejects watch_educational and youtube_like under youtube_policy_restricted with 0 XP / 0 coins', () => {
    const before = useEconomyStore.getState().economy;

    const watchOutcome = useEconomyStore.getState().award({
      activity: 'watch_educational',
      contentId: 'yt-vid-1',
      categoryId: 'science',
    });
    expect(watchOutcome.ok).toBe(false);
    expect(watchOutcome.reason).toBe('youtube_policy_restricted');
    expect(watchOutcome.granted).toBeUndefined();

    const likeOutcome = useEconomyStore.getState().award({
      activity: 'youtube_like' as RewardActivity,
      contentId: 'yt-vid-1',
      categoryId: 'science',
    });
    expect(likeOutcome.ok).toBe(false);
    expect(likeOutcome.reason).toBe('youtube_policy_restricted');
    expect(likeOutcome.granted).toBeUndefined();

    expect(useEconomyStore.getState().economy).toEqual(before);
    expect(useEconomyStore.getState().evidence).toHaveLength(0);
  });

  it('manages custom categories and custom subcategories cleanly', () => {
    const branch = useEconomyStore.getState().addCustomCategory('Arquitetura', 'Espaços e sistemas.');
    expect(useEconomyStore.getState().customBranches).toHaveLength(1);
    expect(branch.isCustom).toBe(true);

    const sub = useEconomyStore.getState().addCustomSubcategory(
      branch.id,
      'Urbanismo silencioso',
      'Desenho urbano focado em caminhabilidade.',
    );
    expect(useEconomyStore.getState().customSubcategories[branch.id]).toHaveLength(1);
    expect(useEconomyStore.getState().customSubcategories[branch.id]?.[0]?.id).toBe(sub.id);

    useEconomyStore.getState().removeCustomSubcategory(branch.id, sub.id);
    expect(useEconomyStore.getState().customSubcategories[branch.id]).toHaveLength(0);

    useEconomyStore.getState().removeCustomCategory(branch.id);
    expect(useEconomyStore.getState().customBranches).toHaveLength(0);
    expect(useEconomyStore.getState().customSubcategories[branch.id]).toBeUndefined();
  });

  it('creates personal (custom) and long-term (challenge) missions via createCustomMission and allows completion + claim', () => {
    const personal = useEconomyStore.getState().createCustomMission({
      title: 'Resumir capítulo hoje',
      description: 'Escrever síntese com 3 pontos.',
      categoryId: 'philosophy',
      target: 1,
      horizon: 'personal',
    });
    expect(personal.kind).toBe('custom');
    expect(personal.metric).toBe('apply');
    expect(personal.progressContexts).toEqual(['philosophy']);

    const longTerm = useEconomyStore.getState().createCustomMission({
      title: 'Construir protótipo funcional',
      description: 'Publicar versão inicial.',
      categoryId: 'technology',
      target: 3,
      horizon: 'long_term',
    });
    expect(longTerm.kind).toBe('challenge');
    expect(longTerm.metric).toBe('project');
    expect(longTerm.target).toBe(3);

    const coinsBefore = useEconomyStore.getState().economy.coins;
    const xpBefore = useEconomyStore.getState().economy.xp;

    useEconomyStore.getState().completeManualMission(personal.id);
    useEconomyStore.getState().completeManualMission(longTerm.id);

    const claimPersonal = useEconomyStore.getState().claimMission(personal.id);
    const claimLongTerm = useEconomyStore.getState().claimMission(longTerm.id);

    expect(claimPersonal.ok).toBe(true);
    expect(claimLongTerm.ok).toBe(true);
    expect(useEconomyStore.getState().economy.xp).toBe(xpBefore + personal.xpReward + longTerm.xpReward);
    expect(useEconomyStore.getState().economy.coins).toBe(coinsBefore + personal.coinReward + longTerm.coinReward);
  });

  it('blocks duplicate equipment purchase and supports egg purchase + hatchEgg', () => {
    useEconomyStore.setState({
      economy: { ...useEconomyStore.getState().economy, coins: 1000 },
    });

    const firstEq = useEconomyStore.getState().purchase({
      itemId: 'eq-cape-apprentice',
      name: 'Capa do Aprendiz',
      cost: 120,
      kind: 'equipment',
      slot: 'cape',
    });
    expect(firstEq.ok).toBe(true);

    const duplicateEq = useEconomyStore.getState().purchase({
      itemId: 'eq-cape-apprentice',
      name: 'Capa do Aprendiz',
      cost: 120,
      kind: 'equipment',
      slot: 'cape',
    });
    expect(duplicateEq.ok).toBe(false);
    expect(useEconomyStore.getState().economy.coins).toBe(880);

    const eggBuy = useEconomyStore.getState().purchase({
      itemId: 'egg-obsidian',
      name: 'Ovo de Obsidiana',
      cost: 220,
      kind: 'egg',
    });
    expect(eggBuy.ok).toBe(true);
    expect(useEconomyStore.getState().economy.coins).toBe(660);

    const hatch = useEconomyStore.getState().hatchEgg('egg-obsidian');
    expect(hatch.ok).toBe(true);
    expect(hatch.petId).toBe('pet-cat-shadow');

    const inv = useEconomyStore.getState().inventory;
    expect(inv.some((entry) => entry.itemId === 'egg-obsidian')).toBe(false);
    expect(inv.some((entry) => entry.itemId === 'pet-cat-shadow' && entry.kind === 'pet')).toBe(true);
  });

  it('persists setPetStyle, equipItem, unequipSlot, and deactivatePet properly', () => {
    useEconomyStore.setState({
      economy: { ...useEconomyStore.getState().economy, coins: 1000 },
    });

    useEconomyStore.getState().purchase({
      itemId: 'eq-cape-apprentice',
      name: 'Capa do Aprendiz',
      cost: 120,
      kind: 'equipment',
      slot: 'cape',
    });
    useEconomyStore.getState().purchase({
      itemId: 'pet-cat-shadow',
      name: 'Gato Sombra',
      cost: 300,
      kind: 'pet',
    });

    useEconomyStore.getState().equipItem('eq-cape-apprentice', 'cape');
    expect(useProfileStore.getState().equipped.cape).toBe('eq-cape-apprentice');
    expect(
      useEconomyStore.getState().inventory.find((entry) => entry.itemId === 'eq-cape-apprentice')?.equipped,
    ).toBe(true);

    useEconomyStore.getState().unequipSlot('cape');
    expect(useProfileStore.getState().equipped.cape).toBeUndefined();
    expect(
      useEconomyStore.getState().inventory.find((entry) => entry.itemId === 'eq-cape-apprentice')?.equipped,
    ).toBe(false);

    useEconomyStore.getState().activatePet('pet-cat-shadow');
    useEconomyStore.getState().setPetStyle('pet-cat-shadow', 'halo');
    expect(useProfileStore.getState().activePetId).toBe('pet-cat-shadow');
    expect(useEconomyStore.getState().petStyles['pet-cat-shadow']).toBe('halo');

    useEconomyStore.getState().deactivatePet();
    expect(useProfileStore.getState().activePetId).toBeUndefined();
    expect(
      useEconomyStore.getState().inventory.find((entry) => entry.itemId === 'pet-cat-shadow')?.equipped,
    ).toBe(false);
    expect(useEconomyStore.getState().petStyles['pet-cat-shadow']).toBe('halo');
  });
});
