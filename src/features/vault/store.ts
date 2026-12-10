import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { dropSeedStep, persisted, uid } from '@/lib/store';
import { MONTHS, daysUntil } from '@/features/stash/dates';

export const DOC_TYPES = ['ID', 'Ticket', 'Insurance', 'Bill'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const REMIND = [
  { label: '1 month before', months: 1 },
  { label: '3 months before', months: 3 },
  { label: '6 months before', months: 6 },
] as const;

export type VaultDoc = {
  id: string;
  name: string;
  type: DocType;
  /** Expiry, renewal or travel date (ISO). */
  expires?: string;
  remindMonths: number;
  /** Scan (image) or picked file. Stays on this phone. */
  file?: { uri: string; name: string; mime?: string };
  /** Car papers show the car icon and open Home (Adulting). */
  car?: boolean;
  /** Flight ticket route, e.g. DEL to BOM. */
  route?: { from: string; to: string };
  notifId?: string | null;
  addedAt: string;
};

type VaultData = {
  docs: VaultDoc[];
  lastBackup: string;
};
type VaultActions = {
  add: (d: Omit<VaultDoc, 'id' | 'addedAt' | 'notifId'>) => Promise<void>;
  remove: (id: string) => void;
  markBackup: () => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    vault: VaultData;
  }
}

/** A fresh install: an empty vault, never backed up. */
export const empty = (): VaultData => ({ docs: [], lastBackup: '' });

/** Sample documents from the Vault artboards. */
export const seed = (): VaultData => ({
  docs: [
    { id: 'ticket', name: 'Flight DEL to BOM', type: 'Ticket', expires: '2026-12-14T07:20:00', remindMonths: 1, route: { from: 'DEL', to: 'BOM' }, addedAt: '2026-11-20T10:00:00.000Z' },
    { id: 'puc', name: 'Car PUC', type: 'Bill', expires: '2026-12-26T00:00:00', remindMonths: 1, car: true, addedAt: '2026-06-26T10:00:00.000Z' },
    { id: 'passport', name: 'Passport', type: 'ID', expires: '2031-03-15T00:00:00', remindMonths: 6, addedAt: '2021-03-15T10:00:00.000Z' },
    { id: 'dl', name: 'Driving licence', type: 'ID', expires: '2034-08-02T00:00:00', remindMonths: 6, addedAt: '2014-08-02T10:00:00.000Z' },
    { id: 'health', name: 'Health insurance', type: 'Insurance', expires: '2027-03-31T00:00:00', remindMonths: 1, addedAt: '2026-04-01T10:00:00.000Z' },
  ],
  lastBackup: '2026-12-02T10:00:00.000Z',
});

/** One expiry alert, `months` before the date, at 9 am. Skipped on web or when the day has passed. */
async function scheduleExpiry(d: Omit<VaultDoc, 'id' | 'addedAt' | 'notifId'>) {
  if (Platform.OS === 'web' || !d.expires) return null;
  const at = new Date(d.expires);
  at.setMonth(at.getMonth() - d.remindMonths);
  at.setHours(9, 0, 0, 0);
  if (at.getTime() <= Date.now()) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: `${d.name} ${d.type === 'Ticket' ? 'is coming up' : 'expires soon'}`, body: `${expiryText(d as VaultDoc)}. Sort it out now.`, data: { to: 'Vault' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  } catch {
    return null;
  }
}

export const useVault = persisted('vault', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): VaultActions => ({
    add: async (d) => {
      const id = uid();
      set((s) => ({ docs: [...s.docs, { ...d, id, addedAt: new Date().toISOString(), notifId: null }] }));
      const notifId = await scheduleExpiry(d);
      if (notifId) set((s) => ({ docs: s.docs.map((x) => (x.id === id ? { ...x, notifId } : x)) }));
    },
    remove: (id) =>
      set((s) => {
        const d = s.docs.find((x) => x.id === id);
        if (d?.notifId && Platform.OS !== 'web') Notifications.cancelScheduledNotificationAsync(d.notifId).catch(() => {});
        return { docs: s.docs.filter((x) => x.id !== id) };
      }),
    markBackup: () => set({ lastBackup: new Date().toISOString() }),
  }),
});

/* ---------- selectors ---------- */

/** Days counted as "soon": shown in bold and on Stash under Handle this. */
export const SOON_DAYS = 30;

/** '18 days left', 'Until 2031', 'Renews in March', 'Expired'. */
export function expiryText(d: VaultDoc, now = new Date()) {
  if (!d.expires) return '';
  const n = daysUntil(d.expires, now);
  if (n < 0) return 'Expired';
  if (n === 0) return 'Today';
  if (n <= SOON_DAYS) return n === 1 ? '1 day left' : `${n} days left`;
  const e = new Date(d.expires);
  if (d.type === 'Insurance' || d.type === 'Bill') return `Renews in ${MONTHS[e.getMonth()]}`;
  return `Until ${e.getFullYear()}`;
}

export const isSoon = (d: VaultDoc, now = new Date()) => !!d.expires && daysUntil(d.expires, now) <= SOON_DAYS;

/** The next upcoming ticket with a route, for the boarding-pass card. */
export function nextTicket(docs: VaultDoc[], now = new Date()) {
  return docs
    .filter((d) => d.type === 'Ticket' && d.route && d.expires && daysUntil(d.expires, now) >= 0)
    .sort((a, b) => (a.expires! < b.expires! ? -1 : 1))[0];
}

/** Airport codes on the ticket card. Unknown codes show without a city. */
export const CITY: Record<string, string> = {
  DEL: 'Delhi', BOM: 'Mumbai', BLR: 'Bengaluru', MAA: 'Chennai', CCU: 'Kolkata', HYD: 'Hyderabad', GOI: 'Goa', PNQ: 'Pune', AMD: 'Ahmedabad', JAI: 'Jaipur', COK: 'Kochi', LKO: 'Lucknow', IXC: 'Chandigarh', ATQ: 'Amritsar', SXR: 'Srinagar', DXB: 'Dubai', LHR: 'London', SIN: 'Singapore', JFK: 'New York',
};

/** 'DEL to BOM', 'DEL-BOM', 'del bom flight' -> route. */
export function parseRoute(name: string) {
  const m = name.toUpperCase().match(/\b([A-Z]{3})\b\s*(?:TO|-|>|→|\s)\s*\b([A-Z]{3})\b/);
  return m ? { from: m[1], to: m[2] } : undefined;
}

/** Plain text list for Export now. Files stay on the phone. */
export function vaultText(docs: VaultDoc[]) {
  return ['lokin vault', ...docs.map((d) => `- ${d.name} (${d.type})${d.expires ? `: ${expiryText(d)}` : ''}${d.file ? `, file ${d.file.name}` : ''}`)].join('\n');
}
