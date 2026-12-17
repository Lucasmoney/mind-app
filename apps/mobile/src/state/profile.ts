import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EquipmentSlot, RecommendationMix, UserPreferences } from '@mind/core';
import { mindStorage } from '@/data/local/storage';

export const DEFAULT_PREFERENCES: UserPreferences = {
  userId: 'local',
  favoriteCategoryIds: ['philosophy', 'psychology', 'science'],
  hiddenCategoryIds: [],
  hiddenChannelIds: [],
  blockedKeywords: [],
  trustedChannelIds: [],
  hideShorts: true,
  hideKids: true,
  prioritizeEducational: true,
  reduceEntertainment: false,
  mix: { knowledge: 65, discovery: 25, entertainment: 10 },
  autoplay: false,
  notificationsEnabled: false,
  theme: 'dark',
};

interface OnboardingInput {
  displayName: string;
  favoriteCategoryIds?: string[];
  mix?: RecommendationMix;
  hideShorts?: boolean;
  reduceEntertainment?: boolean;
}

interface ProfileStore {
  displayName: string;
  onboarded: boolean;
  createdAt: string;
  title: string;
  avatarSeed: string;
  equipped: Partial<Record<EquipmentSlot, string>>;
  activePetId?: string;
  preferences: UserPreferences;
  setDisplayName: (name: string) => void;
  completeOnboarding: (input: OnboardingInput) => void;
  setPreferences: (patch: Partial<UserPreferences>) => void;
  toggleFavoriteCategory: (id: string) => void;
  toggleHiddenCategory: (id: string) => void;
  toggleHiddenChannel: (id: string) => void;
  toggleTrustedChannel: (id: string) => void;
  setBlockedKeywords: (words: string[]) => void;
  setMix: (mix: RecommendationMix) => void;
  equip: (slot: EquipmentSlot, itemId: string | undefined) => void;
  setActivePet: (petId: string | undefined) => void;
  setTitle: (title: string) => void;
  skipOnboarding: () => void;
  resetProfile: () => void;
}

const initial = {
  displayName: 'Visitante',
  onboarded: false,
  createdAt: new Date().toISOString(),
  title: 'Aprendiz',
  avatarSeed: 'mind',
  equipped: {} as Partial<Record<EquipmentSlot, string>>,
  activePetId: undefined as string | undefined,
  preferences: DEFAULT_PREFERENCES,
};

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set, get) => ({
      ...initial,
      setDisplayName: (displayName) => set({ displayName: displayName.trim() || 'Visitante' }),
      completeOnboarding: (input) =>
        set((state) => ({
          onboarded: true,
          displayName: input.displayName.trim() || 'Visitante',
          preferences: {
            ...state.preferences,
            favoriteCategoryIds: input.favoriteCategoryIds ?? state.preferences.favoriteCategoryIds,
            mix: input.mix ?? state.preferences.mix,
            hideShorts: input.hideShorts ?? state.preferences.hideShorts,
            reduceEntertainment: input.reduceEntertainment ?? state.preferences.reduceEntertainment,
          },
        })),
      setPreferences: (patch) => set((state) => ({ preferences: { ...state.preferences, ...patch } })),
      toggleFavoriteCategory: (id) =>
        set((state) => {
          const exists = state.preferences.favoriteCategoryIds.includes(id);
          return {
            preferences: {
              ...state.preferences,
              favoriteCategoryIds: exists
                ? state.preferences.favoriteCategoryIds.filter((item) => item !== id)
                : [...state.preferences.favoriteCategoryIds, id],
            },
          };
        }),
      toggleHiddenCategory: (id) =>
        set((state) => {
          const exists = state.preferences.hiddenCategoryIds.includes(id);
          return {
            preferences: {
              ...state.preferences,
              hiddenCategoryIds: exists
                ? state.preferences.hiddenCategoryIds.filter((item) => item !== id)
                : [...state.preferences.hiddenCategoryIds, id],
            },
          };
        }),
      toggleTrustedChannel: (id) =>
        set((state) => {
          const exists = state.preferences.trustedChannelIds.includes(id);
          return {
            preferences: {
              ...state.preferences,
              trustedChannelIds: exists
                ? state.preferences.trustedChannelIds.filter((item) => item !== id)
                : [...state.preferences.trustedChannelIds, id],
            },
          };
        }),
      toggleHiddenChannel: (id) =>
        set((state) => {
          const exists = state.preferences.hiddenChannelIds.includes(id);
          return {
            preferences: {
              ...state.preferences,
              hiddenChannelIds: exists
                ? state.preferences.hiddenChannelIds.filter((item) => item !== id)
                : [...state.preferences.hiddenChannelIds, id],
            },
          };
        }),
      setBlockedKeywords: (words) =>
        set((state) => ({ preferences: { ...state.preferences, blockedKeywords: words } })),
      setMix: (mix) => set((state) => ({ preferences: { ...state.preferences, mix } })),
      equip: (slot, itemId) =>
        set((state) => {
          const equipped = { ...state.equipped };
          if (itemId) equipped[slot] = itemId;
          else delete equipped[slot];
          return { equipped };
        }),
      setActivePet: (activePetId) => set({ activePetId }),
      setTitle: (title) => set({ title }),
      skipOnboarding: () => set({ onboarded: true, displayName: get().displayName || 'Visitante' }),
      resetProfile: () => set({ ...initial, createdAt: new Date().toISOString(), preferences: DEFAULT_PREFERENCES }),
    }),
    { name: 'mind.profile', storage: mindStorage, version: 1 },
  ),
);
