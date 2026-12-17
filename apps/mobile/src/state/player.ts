import { create } from 'zustand';

interface PlayerStore {
  currentVideoId?: string;
  startAt: number;
  playing: boolean;
  rate: number;
  open: (videoId: string, startAt?: number) => void;
  setPosition: (seconds: number) => void;
  setPlaying: (playing: boolean) => void;
  setRate: (rate: number) => void;
  close: () => void;
}

/** Transient playback state. Watch progress is persisted in the library store. */
export const usePlayerStore = create<PlayerStore>((set) => ({
  currentVideoId: undefined,
  startAt: 0,
  playing: false,
  rate: 1,
  open: (videoId, startAt = 0) => set({ currentVideoId: videoId, startAt, playing: false }),
  setPosition: (seconds) => set({ startAt: Math.max(0, seconds) }),
  setPlaying: (playing) => set({ playing }),
  setRate: (rate) => set({ rate }),
  close: () => set({ currentVideoId: undefined, startAt: 0, playing: false, rate: 1 }),
}));
