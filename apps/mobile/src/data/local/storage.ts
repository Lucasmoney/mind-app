import Storage from 'expo-sqlite/kv-store';
import { createJSONStorage } from 'zustand/middleware';

/**
 * Offline-first cache on the device, backed by SQLite (expo-sqlite/kv-store).
 * The API owns the relational source of truth; this store keeps the app usable
 * offline and survives restarts. Auth tokens never go here (SecureStore).
 */
export const mindStorage = createJSONStorage(() => ({
  getItem: (name: string) => Storage.getItemSync(name),
  setItem: (name: string, value: string) => Storage.setItemSync(name, value),
  removeItem: (name: string) => {
    Storage.removeItemSync(name);
  },
}));

export function clearLocalData(): void {
  for (const key of ['mind.profile', 'mind.economy', 'mind.library', 'mind.music']) {
    Storage.removeItemSync(key);
  }
}

export { Storage };
