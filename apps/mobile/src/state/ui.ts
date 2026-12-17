import { create } from 'zustand';

export type ToastTone = 'neutral' | 'reward' | 'error';

interface Toast {
  message: string;
  tone: ToastTone;
}

interface UiStore {
  toast?: Toast;
  showToast: (message: string, tone?: ToastTone) => void;
  clearToast: () => void;
}

export const useUiStore = create<UiStore>((set) => ({
  toast: undefined,
  showToast: (message, tone = 'neutral') => set({ toast: { message, tone } }),
  clearToast: () => set({ toast: undefined }),
}));
