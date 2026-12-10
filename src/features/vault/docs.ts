import { create } from 'zustand';

import type { VaultDoc } from './types';

/** The decrypted documents. In memory only, empty whenever the vault is locked. */
export const useVaultDocs = create<{
  docs: VaultDoc[];
  set: (docs: VaultDoc[]) => void;
  clear: () => void;
}>((set) => ({
  docs: [],
  set: (docs) => set({ docs }),
  clear: () => set({ docs: [] }),
}));
