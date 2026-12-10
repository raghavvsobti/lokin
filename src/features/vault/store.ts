import { dropSeedStep, persisted } from '@/lib/store';
import { seedId } from '@/lib/id';
import { addDays, dayKey, now, type Day, type Ms } from '@/lib/time';
import { touch } from '@/lib/record';
import type { MediaRef } from '@/lib/media';
import { legacySeed, type LegacyDoc } from './legacy';
import type { DocType, RemindKey, VaultDoc, VaultIndexEntry, VaultSettings } from './types';

export * from './types';

type VaultData = {
  /** The plain index. Ids, types and dates only. */
  docs: VaultIndexEntry[];
  settings: VaultSettings;
};

type VaultActions = {
  setSettings: (p: Partial<VaultSettings>) => void;
  putIndex: (e: VaultIndexEntry) => void;
  dropIndex: (id: string) => void;
  dismiss: (id: string) => void;
  /** Drop the plain copy of these documents once they are encrypted. */
  clearPlain: (ids: string[]) => void;
  markBackup: (verified: boolean) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    vault: VaultData;
  }
}

export const defaultSettings = (): VaultSettings => ({ autoLock: '1m', blockScreenshots: true, showNamesInAlerts: false, lastBackup: null, lastBackupVerified: false });

/** A fresh install: an empty vault that was never backed up. */
export const empty = (): VaultData => ({ docs: [], settings: defaultSettings() });

/** Sample documents from the Vault artboards, dates relative to today. Names live in `seedDocs`. */
export const SEED_SLUGS = ['ticket', 'puc', 'passport', 'dl', 'health'] as const;
type Slug = (typeof SEED_SLUGS)[number];

const SEED: Record<Slug, { name: string; type: DocType; ahead: number; time?: number; car?: boolean; route?: { from: string; to: string }; remind: RemindKey }> = {
  ticket: { name: 'Flight DEL to BOM', type: 'Ticket', ahead: 4, time: 440, route: { from: 'DEL', to: 'BOM' }, remind: '1d' },
  puc: { name: 'Car PUC', type: 'Bill', ahead: 16, car: true, remind: '1m' },
  passport: { name: 'Passport', type: 'ID', ahead: 1560, remind: '6m' },
  dl: { name: 'Driving licence', type: 'ID', ahead: 2800, remind: '6m' },
  health: { name: 'Health insurance', type: 'Insurance', ahead: 110, remind: '1m' },
};

export const isSeedId = (id: string): boolean => id.startsWith('seed:vault:');

export const seed = (at: Ms): VaultData => {
  const today = dayKey(at);
  return {
    docs: SEED_SLUGS.map((slug) => ({
      id: seedId('vault', slug), createdAt: at, updatedAt: at, deletedAt: null,
      type: SEED[slug].type, expires: addDays(today, SEED[slug].ahead), remind: SEED[slug].remind, car: !!SEED[slug].car, dismissedAt: null, blob: null,
    })),
    settings: defaultSettings(),
  };
};

/** The private side of a sample document, rebuilt from its index entry. Never stored. */
export function seedDoc(e: VaultIndexEntry): VaultDoc | null {
  const slug = e.id.slice('seed:vault:'.length) as Slug;
  const s = SEED[slug];
  if (!s) return null;
  return { id: e.id, name: s.name, type: e.type, expires: e.expires, dayKnown: true, time: s.time ?? null, remind: e.remind, file: null, car: e.car, route: s.route ?? null, createdAt: e.createdAt, updatedAt: e.updatedAt };
}

const dayOf = (iso?: string): Day | null => (iso ? iso.slice(0, 10) : null);
const remindOf = (months: number): RemindKey => (months >= 6 ? '6m' : months >= 3 ? '3m' : '1m');

const entryOfLegacy = (d: LegacyDoc): VaultIndexEntry => {
  const at = Date.parse(d.addedAt) || 0;
  return {
    id: d.id, createdAt: at, updatedAt: at, deletedAt: null,
    type: d.type, expires: dayOf(d.expires), remind: remindOf(d.remindMonths), car: !!d.car, dismissedAt: null, blob: null, plain: d,
  };
};

/**
 * Version 2 held full documents in plain JSON. Version 3 keeps an index, each entry holding its old
 * plain document until the first unlock encrypts it. The backup stamp is dropped: nothing was exported.
 */
export function migrateV3(old: Record<string, unknown>): Record<string, unknown> {
  const docs = ((old.docs as LegacyDoc[] | undefined) ?? []).filter((d) => d && typeof d.id === 'string');
  return { docs: docs.map(entryOfLegacy), settings: defaultSettings() };
}

/** Version 3 builds kept waiting plain documents in a separate `legacy` list. Version 4 moves each onto its entry. */
export function migrateV4(old: Record<string, unknown>): Record<string, unknown> {
  const { legacy, ...rest } = old as { legacy?: LegacyDoc[]; docs?: VaultIndexEntry[] };
  const waiting = (legacy ?? []).filter((d) => d && typeof d.id === 'string');
  const docs = (rest.docs ?? []).map((e) => {
    const d = waiting.find((x) => x.id === e.id);
    return d ? { ...e, plain: d } : e;
  });
  for (const d of waiting) if (!docs.some((e) => e.id === d.id)) docs.push(entryOfLegacy(d));
  return { ...rest, docs };
}

export const useVault = persisted('vault', {
  version: 4,
  empty,
  seed,
  media: (d): MediaRef[] =>
    d.docs.filter((e) => e.blob).map((e) => ({ id: e.id, path: e.blob!.path, kind: 'file', mime: 'application/octet-stream', bytes: e.blob!.bytes, createdAt: e.createdAt })),
  migrations: {
    2: dropSeedStep(legacySeed as never, (() => ({ docs: [], lastBackup: '' })) as never),
    3: (old) => migrateV3(old),
    4: (old) => migrateV4(old),
  },
  actions: (set): VaultActions => ({
    setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
    putIndex: (e) => set((s) => ({ docs: s.docs.some((x) => x.id === e.id) ? s.docs.map((x) => (x.id === e.id ? e : x)) : [...s.docs, e] })),
    dropIndex: (id) => set((s) => ({ docs: s.docs.filter((x) => x.id !== id) })),
    dismiss: (id) => set((s) => ({ docs: s.docs.map((x) => (x.id === id ? touch(x, { dismissedAt: now() }) : x)) })),
    clearPlain: (ids) => set((s) => ({ docs: s.docs.map((x) => (ids.includes(x.id) && x.plain ? (({ plain: _gone, ...rest }) => rest)(x) : x)) })),
    markBackup: (verified) => set((s) => ({ settings: { ...s.settings, lastBackup: now(), lastBackupVerified: verified } })),
  }),
});
