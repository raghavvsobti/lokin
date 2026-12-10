import { dropSeedStep, persisted } from '@/lib/store';

/** The six switches on the Setup screen, in artboard order. */
export type Perm = 'notifications' | 'exactAlarms' | 'battery' | 'contacts' | 'location' | 'usage';

type AuthData = {
  perms: Record<Perm, boolean>;
  /** The user tapped "I saved it" on the recovery phrase. */
  phraseSaved: boolean;
  /** Web only: there is no secure store in the browser, so the phrase lives here. Native keeps it in expo-secure-store. */
  webPhrase: string | null;
};
type AuthActions = {
  setPerm: (k: Perm, on: boolean) => void;
  set: (p: Partial<Pick<AuthData, 'phraseSaved' | 'webPhrase'>>) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    auth: AuthData;
  }
}

/** A fresh install: nothing granted yet. */
export const empty = (): AuthData => ({
  perms: { notifications: false, exactAlarms: false, battery: false, contacts: false, location: false, usage: false },
  phraseSaved: false,
  webPhrase: null,
});

/** The Setup artboard: the first three switches are on. */
export const seed = (): AuthData => ({
  perms: { notifications: true, exactAlarms: true, battery: true, contacts: false, location: false, usage: false },
  phraseSaved: false,
  webPhrase: null,
});

export const useAuth = persisted('auth', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): AuthActions => ({
    setPerm: (k, on) => set((s) => ({ perms: { ...s.perms, [k]: on } })),
    set: (p) => set(p),
  }),
});
