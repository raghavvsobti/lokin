import type { PingKind } from '@/lib/inbox';
import { dropSeedStep, persisted, uid } from '@/lib/store';
import { daysText, EVERY_DAY, fmtTime, fmtTimeShort, type Days } from '@/features/today/dates';

export const STYLES = ['Silent', 'Notification', 'Alarm'] as const;
export type AlarmStyle = (typeof STYLES)[number];
export const SOUNDS = ['Temple bells', 'Soft chime', 'Birdsong', 'Classic bell'] as const;
export const SNOOZES = ['Off', '5 min, 3 times', '10 min, 3 times', '5 min, 5 times'] as const;

/**
 * time: rings at a time on chosen days. interval: water style, every N minutes between two times.
 * saver: streak saver, only if the day is not lit. birthday: 12 am wishes. recap: weekly and monthly recap.
 */
export type AlarmKind = 'time' | 'interval' | 'saver' | 'birthday' | 'recap';

export type Alarm = {
  id: string;
  label: string;
  kind: AlarmKind;
  /** Minutes after midnight. For interval alarms, the start. */
  minutes: number;
  /** Interval alarms: gap and end, in minutes. */
  gap?: number;
  until?: number;
  /** Monday first. */
  days: Days;
  style: AlarmStyle;
  sound: string;
  snooze: string;
  vibrate: boolean;
  ringUntilTicked: boolean;
  quietHours: boolean;
  skipHolidays: boolean;
  on: boolean;
  /** Which ping kind it belongs to, for the on/off switches on Pings. */
  ping: PingKind;
  /** Screen the notification opens. */
  to: string;
  habitId?: string;
  notifIds: string[];
};

export function alarmTitle(a: Alarm): string {
  if (a.kind === 'interval') return `Every ${a.gap ?? 90} min`;
  if (a.kind === 'recap') return `Sunday ${fmtTimeShort(a.minutes)}`;
  return fmtTime(a.minutes);
}

export function alarmSub(a: Alarm): string {
  if (a.kind === 'interval') return `${a.label}. ${fmtTimeShort(a.minutes)} to ${fmtTimeShort(a.until ?? 1200)}. ${a.style}`;
  if (a.kind === 'saver') return `${a.label}. Only if today is not lit`;
  if (a.kind === 'birthday') return `${a.label}. Only on birthdays`;
  if (a.kind === 'recap') return `${a.label}. Monthly on the 1st`;
  return `${a.label}. ${daysText(a.days)}. ${a.style}`;
}

const base = { sound: 'Temple bells', snooze: '5 min, 3 times', vibrate: true, ringUntilTicked: true, quietHours: false, skipHolidays: false, on: true, notifIds: [] as string[] };
const MON_SAT = [true, true, true, true, true, true, false];

const seedAlarms = (): Alarm[] => [
  { ...base, id: 'wake', label: 'Wake up', kind: 'time', minutes: 360, days: EVERY_DAY, style: 'Alarm', ping: 'streak', to: 'Main', habitId: 'wake' },
  { ...base, id: 'gym', label: 'Gym', kind: 'time', minutes: 410, days: MON_SAT, style: 'Notification', ping: 'streak', to: 'Main', habitId: 'gym' },
  { ...base, id: 'water', label: 'Water', kind: 'interval', minutes: 540, gap: 90, until: 1200, days: EVERY_DAY, style: 'Silent', ping: 'water', to: 'Water', ringUntilTicked: false },
  { ...base, id: 'vitd', label: 'Vitamin D', kind: 'time', minutes: 1260, days: EVERY_DAY, style: 'Alarm', ping: 'medicine', to: 'Medicine', quietHours: true },
  { ...base, id: 'saver', label: 'Streak saver', kind: 'saver', minutes: 1260, days: EVERY_DAY, style: 'Notification', ping: 'streak', to: 'Main' },
  { ...base, id: 'read', label: 'Read', kind: 'time', minutes: 1290, days: EVERY_DAY, style: 'Notification', ping: 'streak', to: 'Main', habitId: 'read', on: false },
  { ...base, id: 'bday', label: 'Birthday wishes', kind: 'birthday', minutes: 0, days: EVERY_DAY, style: 'Alarm', ping: 'wish', to: 'Midnight', quietHours: true },
  { ...base, id: 'recap', label: 'Weekly recap', kind: 'recap', minutes: 1200, days: [false, false, false, false, false, false, true], style: 'Notification', ping: 'recap', to: 'Report' },
];

type AlarmsData = { alarms: Alarm[] };
type AlarmsActions = {
  save: (a: Omit<Alarm, 'id'> & { id?: string }) => string;
  patch: (id: string, p: Partial<Alarm>) => void;
  remove: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    alarms: AlarmsData;
  }
}

/** A fresh install: no alarms. */
export const empty = (): AlarmsData => ({ alarms: [] });

/** Sample alarms from the Alarms artboard. */
export const seed = (): AlarmsData => ({ alarms: seedAlarms() });

export const useAlarms = persisted('alarms', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): AlarmsActions => ({
    save: (a) => {
      const id = a.id ?? uid();
      set((s) => ({ alarms: s.alarms.some((x) => x.id === id) ? s.alarms.map((x) => (x.id === id ? { ...a, id } : x)) : [...s.alarms, { ...a, id }] }));
      return id;
    },
    patch: (id, p) => set((s) => ({ alarms: s.alarms.map((a) => (a.id === id ? { ...a, ...p } : a)) })),
    remove: (id) => set((s) => ({ alarms: s.alarms.filter((a) => a.id !== id) })),
  }),
});

export const newAlarm = (p: Partial<Alarm> = {}): Omit<Alarm, 'id'> => ({ ...base, label: 'Alarm', kind: 'time', minutes: 420, days: EVERY_DAY, style: 'Alarm', ping: 'streak', to: 'Main', ...p });
