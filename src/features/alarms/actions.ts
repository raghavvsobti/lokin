import { nativeRing, reconcile } from '@/lib/notify';
import { now } from '@/lib/time';
import { topicOf } from './lines';
import { useAlarms, newAlarm, type Alarm, type NewAlarm } from './store';

/** Every change to an alarm ends with the engine making the phone match the store. */
const sync = () => reconcile();

export async function setAlarmOn(id: string, on: boolean) {
  useAlarms.getState().patch(id, { on });
  await sync();
}

/**
 * Save an alarm, then make the phone match. The record is kept either way: `rang` is false when the
 * engine could not schedule it, so the screen can say so and stay (AlarmEdit spec 10).
 */
export async function saveAlarmChecked(a: NewAlarm): Promise<{ id: string; rang: boolean }> {
  const id = useAlarms.getState().save(a);
  const res = await sync();
  return { id, rang: !res.problems.includes('schedule-failed') };
}

/** Save an alarm and make the phone match. Returns its id. */
export async function saveAlarm(a: NewAlarm): Promise<string> {
  return (await saveAlarmChecked(a)).id;
}

/** Soft delete. The caller offers Undo with `restoreAlarm`. */
export async function deleteAlarm(id: string) {
  useAlarms.getState().remove(id);
  await sync();
}

export async function restoreAlarm(id: string) {
  useAlarms.getState().restore(id);
  await sync();
}

/** An archived habit keeps no alarms: they are switched off, not lost. */
export async function pauseAlarmsOfHabit(habitId: string) {
  const { alarms, patch } = useAlarms.getState();
  let any = false;
  for (const a of alarms) if (a.habitId === habitId && a.deletedAt === null && a.on) { patch(a.id, { on: false }); any = true; }
  if (any) await sync();
}

/** The test ring: a one-off about ten seconds from now, under its own key. */
export const TEST_AFTER_MS = 10_000;
type Tested = Pick<Alarm, 'label' | 'style' | 'vibrate' | 'to'> & Partial<Pick<Alarm, 'line' | 'ping' | 'timeMin' | 'sound' | 'soundName'>>;
export function testRequest(a: Tested, at = now()) {
  return {
    key: 'alarm:test:once', kind: 'alarm' as const, ownerId: 'test', when: { type: 'once' as const, at: at + TEST_AFTER_MS }, title: a.label || 'Alarm', body: 'Test alarm',
    to: a.to || 'Main', channel: a.style === 'Silent' ? ('silent' as const) : a.style === 'Alarm' ? (a.vibrate ? ('alarm' as const) : ('alarm_novib' as const)) : ('reminder' as const), exact: a.style === 'Alarm',
    topic: topicOf(a.label, a.ping, a.timeMin), ...(a.line?.trim() ? { line: a.line.trim() } : {}),
    ...(a.sound && a.sound !== 'default' && a.style !== 'Silent' ? { sound: a.sound, soundName: a.soundName ?? '' } : {}),
  };
}
export { newAlarm };

let pendingTest: (ReturnType<typeof testRequest> & { followUps?: { gapMin: number; times: number } }) | null = null;
/** Ring a test of this alarm in ten seconds. */
export async function testAlarm(a: Tested) {
  // On the ring screen a test snoozes for one minute, three times, so the roasts can be tried too.
  pendingTest = nativeRing && a.style === 'Alarm' ? { ...testRequest(a), followUps: { gapMin: 1, times: 3 } } : testRequest(a);
  return reconcile('test-alarm');
}
/** For the planner: the test request while it is still ahead. */
export const currentTest = (at: number) => (pendingTest && pendingTest.when.at > at ? pendingTest : null);

/** The old birthday alarm's switch, once, for the boot step to hand to Pings. */
export function takeLegacyWish(): boolean | null {
  const v = useAlarms.getState().legacyWish;
  if (v !== null) useAlarms.getState().clearLegacyWish();
  return v;
}

/** The old recap alarm's time, once, for the boot step to hand to the recap (D18). */
export function takeLegacyRecap(): number | null {
  const v = useAlarms.getState().legacyRecapMin;
  if (v !== null) useAlarms.getState().clearLegacyRecap();
  return v;
}
