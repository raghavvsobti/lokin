import { persisted } from './store';

export type Appearance = 'system' | 'light' | 'dark';

type Settings = {
  name: string;
  email: string;
  signedIn: boolean;
  appLock: boolean;
  appearance: Appearance;
  quietFrom: string;
  quietTo: string;
  set: (p: Partial<Omit<Settings, 'set'>>) => void;
};

export const useSettings = persisted<Settings>('settings', (set) => ({
  name: 'Raghhav',
  email: '',
  signedIn: false,
  appLock: true,
  appearance: 'system',
  quietFrom: '10:00 pm',
  quietTo: '6:00 am',
  set: (p) => set(p),
}));
