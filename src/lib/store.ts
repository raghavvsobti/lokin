import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * A zustand store saved on the phone. Every feature keeps its own store,
 * named `lokin.<feature>`. Sync to the cloud reads these same stores later.
 */
export function persisted<T extends object>(name: string, init: StateCreator<T, [], []>) {
  return create<T>()(
    persist(init as StateCreator<T, [['zustand/persist', unknown]], []>, {
      name: `lokin.${name}`,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    }),
  );
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
