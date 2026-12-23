import { seedId } from '@/lib/id';
import { create, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import type { PingKind } from '@/lib/notify';
import { persisted } from '@/lib/store';
import type { Min, Ms } from '@/lib/time';
import { migrateAlarmsV1 } from './legacy';
import type { RoastLang } from './lines';

export const STYLES = ['Silent', 'Notification', 'Alarm'] as const;
export type AlarmStyle = (typeof STYLES)[number];
/** The snooze rows of AlarmEdit (artboard copy). */
export const SNOOZES = ['Off', '5 min, 3 times', '10 min, 3 times', '5 min, 5 times'] as const;
export type SnoozeLabel = (typeof SNOOZES)[number];

/**
 * time: rings at a time on chosen days. interval: water style, every N minutes between two times.
 * saver: streak saver, only when the day is not lit. The recap moved to the recap store (D18) and the
 * birthday wishes to Squad. The two Brief times live in the Pings store.
 */
export type AlarmKind = 'time' | 'interval' | 'saver';

export type Snooze = { gapMin: 5 | 10; times: 0 | 3 | 5 };

export type Alarm = BaseRecord & {
  label: string;
  kind: AlarmKind;
  /** Minutes after midnight. For interval alarms, the start. */
  timeMin: Min;
  /** Interval alarms: last ring and gap, in minutes. */
  endMin: Min | null;
  gapMin: number | null;
  /** Monday first. */
  days: boolean[];
  style: AlarmStyle;
  /** 'default', or the address of one of the phone's sounds. */
  sound: string;
  /** The name of that sound. */
  soundName?: string;
  snooze: Snooze;
  vibrate: boolean;
  ringUntilTicked: boolean;
  quietHours: boolean;
  skipHolidays: boolean;
  on: boolean;
  /** Which ping kind it belongs to. */
  ping: PingKind;
  /** Screen the notification opens. */
  to: string;
  habitId: string | null;
  part: 'morning' | 'night' | null;
  /** The person's own words on the ring screen. Missing or '' shows one of Betterish's lines. */
  line?: string;
};

export type AlarmsData = {
  alarms: Alarm[];
  /** The old birthday alarm's switch, waiting to move to the Squad switch. Null when there is nothing to move. */
  legacyWish: boolean | null;
  /** The v1 weekly recap alarm's time, waiting for the boot step to hand it to the recap. */
  legacyRecapMin: Min | null;
  /** The language of the snooze roasts, or Off. */
  roast: RoastLang;
};

export type NewAlarm = Omit<Alarm, keyof BaseRecord> & { id?: string };

const EVERY = [true, true, true, true, true, true, true];
const MON_SAT = [true, true, true, true, true, true, false];

/** A new alarm is never loud by surprise (Q-N2): a plain notification, no snooze, vibrate on. */
export const newAlarm = (p: Partial<NewAlarm> = {}): NewAlarm => ({
  label: '', kind: 'time', timeMin: 420, endMin: null, gapMin: null, days: [...EVERY], style: 'Notification', sound: 'default',
  snooze: { gapMin: 5, times: 0 }, vibrate: true, ringUntilTicked: false, quietHours: false, skipHolidays: false, on: true,
  ping: 'alarm', to: 'Main', habitId: null, part: null, ...p,
});

/** A fresh install: no alarms. A habit gets none until the user adds one. */
export const empty = (): AlarmsData => ({ alarms: [], legacyWish: null, legacyRecapMin: null, roast: 'Hinglish' });

/** Sample alarms from the Alarms artboard. */
export function seed(at: Ms): AlarmsData {
  const mk = (slug: string, o: Partial<NewAlarm> & Pick<NewAlarm, 'label'>): Alarm => ({ ...create<Alarm>({ ...newAlarm(), ...o }, at), id: seedId('alarms', slug) });
  return {
    legacyWish: null,
    legacyRecapMin: null,
    roast: 'Hinglish',
    alarms: [
      mk('wake', { label: 'Wake up', timeMin: 360, style: 'Alarm', ping: 'habit', habitId: seedId('habits', 'wake'), snooze: { gapMin: 5, times: 3 }, ringUntilTicked: true }),
      mk('gym', { label: 'Gym', timeMin: 410, days: MON_SAT, ping: 'habit', habitId: seedId('habits', 'gym') }),
      mk('water', { label: 'Water', kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, style: 'Silent', ping: 'water', to: 'Water' }),
      mk('vitd', { label: 'Vitamin D', timeMin: 1260, style: 'Alarm', ping: 'medicine', to: 'Medicine', quietHours: true }),
      mk('saver', { label: 'Streak saver', kind: 'saver', timeMin: 1260, ping: 'habit' }),
      mk('read', { label: 'Read', timeMin: 1290, ping: 'habit', habitId: seedId('habits', 'read'), on: false }),
    ],
  };
}

type AlarmsActions = {
  save: (a: NewAlarm) => string;
  patch: (id: string, p: Partial<Omit<Alarm, keyof BaseRecord>>) => void;
  /** Soft delete. */
  remove: (id: string) => void;
  restore: (id: string) => void;
  clearLegacyWish: () => void;
  clearLegacyRecap: () => void;
  setRoast: (roast: RoastLang) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    alarms: AlarmsData;
  }
}

export const useAlarms = persisted('alarms', {
  version: 3,
  empty,
  seed,
  migrations: { 2: migrateAlarmsV1, 3: (old) => ({ ...old, roast: 'Hinglish' }) },
  actions: (set): AlarmsActions => ({
    save: (a) => {
      const { id, ...data } = a;
      let made = id;
      set((s) => {
        const prev = id ? s.alarms.find((x) => x.id === id) : undefined;
        if (prev) return { alarms: s.alarms.map((x) => (x.id === id ? touch(x, data) : x)) };
        const rec = create<Alarm>({ ...data, ...(id ? { id } : {}) });
        made = rec.id;
        return { alarms: [...s.alarms, rec] };
      });
      return made as string;
    },
    patch: (id, p) => set((s) => ({ alarms: s.alarms.map((a) => (a.id === id ? touch(a, p) : a)) })),
    remove: (id) => set((s) => ({ alarms: s.alarms.map((a) => (a.id === id ? remove(a) : a)) })),
    restore: (id) => set((s) => ({ alarms: s.alarms.map((a) => (a.id === id ? unremove(a) : a)) })),
    clearLegacyWish: () => set({ legacyWish: null }),
    clearLegacyRecap: () => set({ legacyRecapMin: null }),
    setRoast: (roast) => set({ roast }),
  }),
});

export const useAlarm = (id: string | undefined) => useAlarms((s) => s.alarms.find((a) => a.id === id && a.deletedAt === null));

/** The snooze row label for a snooze. */
export function snoozeLabel(s: Snooze): SnoozeLabel {
  if (s.times === 0) return 'Off';
  return `${s.gapMin} min, ${s.times} times` as SnoozeLabel;
}

/** The snooze for a row label. */
export function snoozeFrom(label: SnoozeLabel): Snooze {
  const m = /^(\d+) min, (\d+) times$/.exec(label);
  return m ? { gapMin: Number(m[1]) as 5 | 10, times: Number(m[2]) as 3 | 5 } : { gapMin: 5, times: 0 };
}

const dayNames = (days: readonly boolean[]) => {
  const on = days.filter(Boolean).length;
  if (on === 7) return 'Every day';
  if (on === 0) return 'Off';
  if (on === 6 && !days[6]) return 'Monday to Saturday';
  if (on === 2 && days[5] && days[6]) return 'Weekends';
  return `${on} days a week`;
};

/** Alarms list order: on alarms by time, then off ones by time. */
export const sortAlarms = (list: readonly Alarm[]): Alarm[] =>
  [...list].sort((a, b) => Number(!a.on) - Number(!b.on) || a.timeMin - b.timeMin || a.label.localeCompare(b.label));

export const alarmTitle = (a: Pick<Alarm, 'label'>) => a.label || 'Alarm';

/** First line of an Alarms row (artboard): the time, or the gap for an interval alarm. */
export function alarmHead(a: Alarm, fmt: (m: number) => string): string {
  return a.kind === 'interval' ? `Every ${a.gapMin ?? 90} min` : fmt(a.timeMin);
}

/** Second line of an Alarms row, from the artboard: "Wake up. Every day. Alarm", "Water. 9 am to 8 pm. Silent". */
export function alarmSub(a: Alarm, fmt?: (m: number) => string): string {
  const label = alarmTitle(a);
  if (a.kind === 'interval') return `${label}. ${fmt ? `${fmt(a.timeMin)} to ${fmt(a.endMin ?? 1200)}. ` : ''}${a.style}`;
  if (a.kind === 'saver') return `${label}. Only if today is not lit`;
  return `${label}. ${dayNames(a.days)}. ${a.style}${a.style !== 'Silent' && a.soundName ? `. ${a.soundName}` : ''}`;
}
