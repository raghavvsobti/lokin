import { persisted } from '@/lib/store';

/** The six switches on the Setup screen, in artboard order. */
export type Perm = 'notifications' | 'exactAlarms' | 'battery' | 'contacts' | 'location' | 'usage';

type Auth = {
  perms: Record<Perm, boolean>;
  /** The user tapped "I saved it" on the recovery phrase. */
  phraseSaved: boolean;
  /** Web only: there is no secure store in the browser, so the phrase lives here. Native keeps it in expo-secure-store. */
  webPhrase: string | null;
  setPerm: (k: Perm, on: boolean) => void;
  set: (p: Partial<Pick<Auth, 'phraseSaved' | 'webPhrase'>>) => void;
};

export const useAuth = persisted<Auth>('auth', (set) => ({
  perms: { notifications: true, exactAlarms: true, battery: true, contacts: false, location: false, usage: false },
  phraseSaved: false,
  webPhrase: null,
  setPerm: (k, on) => set((s) => ({ perms: { ...s.perms, [k]: on } })),
  set: (p) => set(p),
}));
