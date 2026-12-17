import { create } from 'zustand';
import * as WebBrowser from 'expo-web-browser';
import {
  createGoogleConnectUrl,
  disconnectGoogle,
  fetchGoogleStatus,
  fetchPlaylists,
  fetchSubscriptions,
  type GooglePlaylist,
  type GoogleStatus,
  type GoogleSubscription,
} from '@/services/googleApi';

interface GoogleStore {
  status?: GoogleStatus;
  loading: boolean;
  connecting: boolean;
  error?: string;
  subscriptions: GoogleSubscription[];
  playlists: GooglePlaylist[];
  refreshStatus: () => Promise<void>;
  connect: () => Promise<boolean>;
  loadSubscriptions: () => Promise<void>;
  loadPlaylists: () => Promise<void>;
  disconnect: () => Promise<void>;
}

export const useGoogleStore = create<GoogleStore>((set, get) => ({
  loading: false,
  connecting: false,
  subscriptions: [],
  playlists: [],

  refreshStatus: async () => {
    set({ loading: true, error: undefined });
    try {
      const status = await fetchGoogleStatus();
      set({ status, loading: false });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Não foi possível consultar a conexão Google.',
      });
    }
  },

  connect: async () => {
    set({ connecting: true, error: undefined });
    try {
      const url = await createGoogleConnectUrl();
      const result = await WebBrowser.openAuthSessionAsync(url, 'mind://oauth/google');
      set({ connecting: false });
      if (result.type === 'success') {
        await get().refreshStatus();
        if (get().status?.connected) await get().loadSubscriptions();
        return true;
      }
      return false;
    } catch (error) {
      set({
        connecting: false,
        error:
          error instanceof Error
            ? error.message
            : 'Não foi possível abrir a autorização do Google. Verifique as credenciais no servidor.',
      });
      return false;
    }
  },

  loadSubscriptions: async () => {
    if (!get().status?.connected) return;
    try {
      const data = await fetchSubscriptions();
      set({ subscriptions: data.items });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Falha ao carregar inscrições.' });
    }
  },

  loadPlaylists: async () => {
    if (!get().status?.connected) return;
    try {
      const data = await fetchPlaylists();
      set({ playlists: data.items });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Falha ao carregar playlists.' });
    }
  },

  disconnect: async () => {
    try {
      await disconnectGoogle();
      set({ status: { configured: true, connected: false }, subscriptions: [], playlists: [] });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Falha ao desconectar.' });
    }
  },
}));
