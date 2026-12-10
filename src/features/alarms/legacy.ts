/** The alarms store as apk-141bb7b saved it (version 1), its first run sample, and the step to version 2. Frozen. */
import type { Raw } from '@/lib/deep';
import { dropSeedStep, type MigrateCtx } from '@/lib/store';
import type { PingKind } from '@/lib/notify';
import type { Alarm, AlarmKind, AlarmStyle } from './store';

type V1Alarm = {
  id: string; label: string; kind: AlarmKind | 'birthday' | 'recap'; minutes: number; gap?: number; until?: number; days: boolean[];
  style: AlarmStyle; sound: string; snooze: string; vibrate: boolean; ringUntilTicked: boolean; quietHours: boolean; skipHolidays: boolean;
  on: boolean; ping: string; to: string; habitId?: string; notifIds: string[];
};
type V1Alarms = { alarms: V1Alarm[] };

const base = { sound: 'Temple bells', snooze: '5 min, 3 times', vibrate: true, ringUntilTicked: true, quietHours: false, skipHolidays: false, on: true, notifIds: [] as string[] };
const EVERY = [true, true, true, true, true, true, true];
const MON_SAT = [true, true, true, true, true, true, false];

/** The first run sample of apk-141bb7b. */
export const v1Seed = (): V1Alarms => ({
  alarms: [
    { ...base, id: 'wake', label: 'Wake up', kind: 'time', minutes: 360, days: EVERY, style: 'Alarm', ping: 'streak', to: 'Main', habitId: 'wake' },
    { ...base, id: 'gym', label: 'Gym', kind: 'time', minutes: 410, days: MON_SAT, style: 'Notification', ping: 'streak', to: 'Main', habitId: 'gym' },
    { ...base, id: 'water', label: 'Water', kind: 'interval', minutes: 540, gap: 90, until: 1200, days: EVERY, style: 'Silent', ping: 'water', to: 'Water', ringUntilTicked: false },
    { ...base, id: 'vitd', label: 'Vitamin D', kind: 'time', minutes: 1260, days: EVERY, style: 'Alarm', ping: 'medicine', to: 'Medicine', quietHours: true },
    { ...base, id: 'saver', label: 'Streak saver', kind: 'saver', minutes: 1260, days: EVERY, style: 'Notification', ping: 'streak', to: 'Main' },
    { ...base, id: 'read', label: 'Read', kind: 'time', minutes: 1290, days: EVERY, style: 'Notification', ping: 'streak', to: 'Main', habitId: 'read', on: false },
    { ...base, id: 'bday', label: 'Birthday wishes', kind: 'birthday', minutes: 0, days: EVERY, style: 'Alarm', ping: 'wish', to: 'Midnight', quietHours: true },
    { ...base, id: 'recap', label: 'Weekly recap', kind: 'recap', minutes: 1200, days: [false, false, false, false, false, false, true], style: 'Notification', ping: 'recap', to: 'Report' },
  ],
});

const dropSample = dropSeedStep(() => v1Seed() as unknown as Raw, () => ({ alarms: [] }) as unknown as Raw, ['notifIds']);

/** '5 min, 3 times' to a snooze. 'Off' and anything unknown is off. */
export function snoozeOf(text: string): Alarm['snooze'] {
  const m = /^(\d+) min, (\d+) times$/.exec(text);
  const gapMin = m ? Number(m[1]) : 5;
  const times = m ? Number(m[2]) : 0;
  return { gapMin: gapMin === 10 ? 10 : 5, times: times === 5 ? 5 : times === 3 ? 3 : 0 };
}

const pingOf = (a: V1Alarm): PingKind => {
  if (a.ping === 'streak') return a.habitId || a.kind === 'saver' ? 'habit' : 'alarm';
  return (a.ping || 'alarm') as PingKind;
};

/**
 * v1 to v2. The untouched sample goes. The recap alarm belongs to the recap now (D18), the
 * birthday alarm to Squad: its switch is kept in `legacyWish` until the Pings switch takes it over.
 */
export function migrateAlarmsV1(old: Raw, ctx: MigrateCtx): Raw {
  const kept = dropSample(old, ctx) as unknown as Partial<V1Alarms>;
  const list = kept.alarms ?? [];
  const wish = list.find((a) => a.kind === 'birthday');
  const alarms: Alarm[] = list
    .filter((a) => a.kind !== 'birthday' && a.kind !== 'recap')
    .map((a) => ({
      id: a.id, createdAt: ctx.now, updatedAt: ctx.now, deletedAt: null,
      label: a.label, kind: a.kind as AlarmKind, timeMin: a.minutes, endMin: a.until ?? null, gapMin: a.gap ?? null, days: a.days, style: a.style,
      sound: 'default', snooze: snoozeOf(a.snooze), vibrate: a.vibrate, ringUntilTicked: a.ringUntilTicked, quietHours: a.quietHours, skipHolidays: a.skipHolidays,
      on: a.on, ping: pingOf(a), to: a.to, habitId: a.habitId ?? null, part: null,
    }));
  // The sample recap alarm was dropped above; one that is still here was changed, so its time goes to the recap (D18).
  const recap = list.find((a) => a.kind === 'recap');
  return { alarms, legacyWish: wish ? wish.on : null, legacyRecapMin: recap && Number.isInteger(recap.minutes) ? recap.minutes : null } as unknown as Raw;
}
