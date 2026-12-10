import { defineStat, registerStats } from '@/lib/stats';
import { hasOpenItems } from './format';
import type { Note, NotesData } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'notes.liveCount': { arg: void; value: number };
    'notes.openChecklists': { arg: void; value: number };
    'notes.folderCount': { arg: string; value: number };
    'notes.binnedCount': { arg: void; value: number };
  }
}

/** A note in a list: not deleted, not in the bin. */
export const isLive = (n: Pick<Note, 'deletedAt' | 'binnedAt'>): boolean => n.deletedAt == null && !n.binnedAt;

/** In the bin and not yet gone for good. */
export const isBinned = (n: Pick<Note, 'deletedAt' | 'binnedAt'>): boolean => n.deletedAt == null && !!n.binnedAt;

export const liveCount = (s: Pick<NotesData, 'notes'>): number => s.notes.filter(isLive).length;
export const binnedCount = (s: Pick<NotesData, 'notes'>): number => s.notes.filter(isBinned).length;
export const openChecklists = (s: Pick<NotesData, 'notes'>): number => s.notes.filter((n) => isLive(n) && hasOpenItems(n)).length;
export const folderCount = (s: Pick<NotesData, 'notes'>, folderId: string): number => s.notes.filter((n) => isLive(n) && n.folderId === folderId).length;

registerStats([
  defineStat({ id: 'notes.liveCount', needs: ['notes'], daily: false, fn: (s) => liveCount(s.notes) }),
  defineStat({ id: 'notes.openChecklists', needs: ['notes'], daily: false, fn: (s) => openChecklists(s.notes) }),
  defineStat({ id: 'notes.folderCount', needs: ['notes'], daily: false, fn: (s, _at, folderId) => folderCount(s.notes, folderId) }),
  defineStat({ id: 'notes.binnedCount', needs: ['notes'], daily: false, fn: (s) => binnedCount(s.notes) }),
]);
