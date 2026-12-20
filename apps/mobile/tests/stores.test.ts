import { beforeEach, describe, expect, it, vi } from 'vitest';

// The mobile stores persist through expo-sqlite/kv-store. In a Node test we
// replace it with an in-memory implementation: the store logic is what matters.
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

import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useProfileStore } from '@/state/profile';

const NOW = () => new Date().toISOString();

beforeEach(() => {
  useEconomyStore.getState().resetEconomy();
  useLibraryStore.getState().resetLibrary();
  useProfileStore.getState().resetProfile();
});

describe('economy store', () => {
  it('awards an independent MIND learning activity once', () => {
    const first = useEconomyStore.getState().award({
      activity: 'note',
      contentId: 'note-1',
      categoryId: 'psychology',
    });
    expect(first.ok).toBe(true);
    expect(useEconomyStore.getState().economy.xp).toBe(15);

    const second = useEconomyStore.getState().award({
      activity: 'note',
      contentId: 'note-1',
    });
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('duplicate_reward');
    expect(useEconomyStore.getState().economy.xp).toBe(15);
  });

  it('blocks YouTube watch rewards under youtube_policy_restricted and keeps the balance untouched', () => {
    const before = useEconomyStore.getState().economy;
    const result = useEconomyStore.getState().award({
      activity: 'watch_documentary',
      contentId: 'video-2',
      evidence: { completionRatio: 1, foregroundSeconds: 600, backgroundOnly: false },
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('youtube_policy_restricted');
    expect(useEconomyStore.getState().economy).toEqual(before);
  });

  it('pays a completed mission exactly once', () => {
    const mission = useEconomyStore.getState().createMissionFromSuggestion({
      title: 'Ação de teste',
      description: 'Fazer algo pequeno',
      minutes: 5,
    });
    useEconomyStore.getState().completeManualMission(mission.id);
    const before = useEconomyStore.getState().economy.coins;
    const first = useEconomyStore.getState().claimMission(mission.id);
    expect(first.ok).toBe(true);
    expect(useEconomyStore.getState().economy.coins).toBe(before + mission.coinReward);
    const second = useEconomyStore.getState().claimMission(mission.id);
    expect(second.ok).toBe(false);
    expect(useEconomyStore.getState().economy.coins).toBe(before + mission.coinReward);
  });

  it('debits a purchase and keeps separate equipment slots equipped', () => {
    useEconomyStore.setState({ economy: { ...useEconomyStore.getState().economy, coins: 1000 } });
    const cape = useEconomyStore.getState().purchase({ itemId: 'eq-cape-apprentice', name: 'Capa', cost: 120, kind: 'equipment', slot: 'cape' });
    const glasses = useEconomyStore.getState().purchase({ itemId: 'eq-glasses', name: 'Óculos', cost: 300, kind: 'equipment', slot: 'head' });
    expect(cape.ok && glasses.ok).toBe(true);
    useEconomyStore.getState().equipItem('eq-cape-apprentice', 'cape');
    useEconomyStore.getState().equipItem('eq-glasses', 'head');
    const equipped = useEconomyStore.getState().inventory.filter((item) => item.equipped).map((item) => item.itemId);
    expect(equipped.sort()).toEqual(['eq-cape-apprentice', 'eq-glasses']);
    const balance = useEconomyStore.getState().economy.coins;
    expect(balance).toBe(1000 - 120 - 300);
  });

  it('redeems a personal reward and records it', () => {
    useEconomyStore.setState({ economy: { ...useEconomyStore.getState().economy, coins: 500 } });
    const reward = useEconomyStore.getState().personalRewards[0]!;
    const result = useEconomyStore.getState().redeemPersonalReward(reward.id);
    expect(result.ok).toBe(true);
    expect(useEconomyStore.getState().redeemed[0]?.rewardId).toBe(reward.id);
    expect(useEconomyStore.getState().economy.coins).toBe(500 - reward.costCoins);
  });
});

describe('library store', () => {
  it('toggles a saved video between lists and removes it', () => {
    useLibraryStore.getState().toggleSaved('v1');
    expect(useLibraryStore.getState().savedVideos[0]?.list).toBe('favorites');
    useLibraryStore.getState().toggleSaved('v1', 'watch_later');
    expect(useLibraryStore.getState().savedVideos[0]?.list).toBe('watch_later');
    useLibraryStore.getState().toggleSaved('v1', 'watch_later');
    expect(useLibraryStore.getState().savedVideos).toHaveLength(0);
  });

  it('accumulates foreground progress and marks completion', () => {
    useLibraryStore.getState().recordProgress({ videoId: 'v1', positionSeconds: 30, durationSeconds: 100, foregroundDelta: 30 });
    useLibraryStore.getState().recordProgress({ videoId: 'v1', positionSeconds: 95, durationSeconds: 100, foregroundDelta: 65 });
    const entry = useLibraryStore.getState().progress.v1;
    expect(entry?.foregroundSeconds).toBe(95);
    expect(entry?.completed).toBe(true);
  });

  it('appends both sides of a chat to one conversation', () => {
    const id = useLibraryStore.getState().appendMessage({
      videoId: 'v1',
      message: { id: 'm1', role: 'user', content: 'Pergunta', createdAt: NOW() },
    });
    useLibraryStore.getState().appendMessage({
      conversationId: id,
      videoId: 'v1',
      message: { id: 'm2', role: 'assistant', content: 'Resposta', createdAt: NOW() },
    });
    const conversations = useLibraryStore.getState().conversations;
    expect(conversations).toHaveLength(1);
    expect(conversations[0]?.messages).toHaveLength(2);
  });

  it('creates and updates a mind map', () => {
    const map = useLibraryStore.getState().addMindMap({
      videoId: 'v1',
      title: 'Mapa',
      nodes: [{ id: 'root', label: 'Raiz' }],
      edges: [],
      source: 'user',
    });
    useLibraryStore.getState().updateMindMap(map.id, {
      nodes: [...map.nodes, { id: 'child', label: 'Filho', parentId: 'root' }],
    });
    expect(useLibraryStore.getState().mindmaps[0]?.nodes).toHaveLength(2);
  });
});

describe('profile store', () => {
  it('completes onboarding with preferences', () => {
    useProfileStore.getState().completeOnboarding({
      displayName: '  Ana  ',
      favoriteCategoryIds: ['science'],
      mix: { knowledge: 80, discovery: 15, entertainment: 5 },
      hideShorts: true,
    });
    const state = useProfileStore.getState();
    expect(state.onboarded).toBe(true);
    expect(state.displayName).toBe('Ana');
    expect(state.preferences.favoriteCategoryIds).toEqual(['science']);
    expect(state.preferences.mix.knowledge).toBe(80);
  });
});
