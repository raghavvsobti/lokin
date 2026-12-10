import { create } from 'zustand';

import type { MediaRef } from '@/lib/media';

/** Photos picked on ClothPhotos while the piece is not saved yet. Session only, never persisted. */
type Draft = { draftId: string | null; photos: MediaRef[]; set: (draftId: string, photos: MediaRef[]) => void; clear: () => void };

export const useClothDraft = create<Draft>((set) => ({
  draftId: null,
  photos: [],
  set: (draftId, photos) => set({ draftId, photos }),
  clear: () => set({ draftId: null, photos: [] }),
}));
