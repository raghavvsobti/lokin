import { v1SeedKid, type AccountKid } from '@/features/kids/migrate';
import { dropSeedStep, persisted } from '@/lib/store';
import { now as clockNow, type Ms } from '@/lib/time';


type AccountData = {
  /** Habits follow local time when you travel. */
  travelTime: boolean;
  /** Time of the one-summary daily brief. */
  briefTime: string;
  /** Last cloud sync. Sync needs the backend; this is the last time it ran. */
  syncedAt: number;
  /** Last time an export was restored as a test. */
  exportTestedAt: number;
  /** Kids from build apk-141bb7b. They move to the kids store at launch (`adoptKids`), then this is empty. */
  kids: AccountKid[];
};
type AccountActions = {
  set: (p: Partial<Pick<AccountData, 'travelTime' | 'briefTime' | 'syncedAt' | 'exportTestedAt'>>) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    account: AccountData;
  }
}

const MIN = 60e3;
const DAY = 864e5;

/** A fresh install: no kids, nothing synced. */
export const empty = (): AccountData => ({ travelTime: true, briefTime: '7:00 am', syncedAt: 0, exportTestedAt: 0, kids: [] });

/** Sample data from the Settings and Kids artboards. */
export const seed = (now: Ms = clockNow()): AccountData => ({
  travelTime: true,
  briefTime: '7:00 am',
  syncedAt: now - 2 * MIN,
  exportTestedAt: now - 6 * DAY,
  kids: [],
});

/** The first build's sample data, used to drop rows the user never changed (D6). Not for new code. */
const v1Seed = (now: Ms = clockNow()): AccountData => ({ ...seed(now), kids: [v1SeedKid()] });

export const useAccount = persisted('account', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(v1Seed, empty) },
  actions: (set): AccountActions => ({
    set: (p) => set(p),
  }),
});

/** '2 min ago', '6 days ago'. */
export function ago(t: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / MIN));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
}
