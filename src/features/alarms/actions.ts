import { useHabits } from '@/features/habits/store';
import { dayState } from '@/features/habits/streak';
import { today as todayKey } from '@/features/today/dates';
import { useToday } from '@/features/today/store';
import { cancelAll, scheduleAlarm } from './schedule';
import { useAlarms, type Alarm } from './store';

const litToday = () => dayState(useHabits.getState(), todayKey(), useToday.getState().modeDays) === 'lit';

/** Turn an alarm on or off and keep its notifications in step. */
export async function setAlarmOn(a: Alarm, on: boolean) {
  const { patch } = useAlarms.getState();
  patch(a.id, { on });
  if (!on) { await cancelAll(a.notifIds); patch(a.id, { notifIds: [] }); return; }
  const ids = await scheduleAlarm({ ...a, on: true }, litToday());
  patch(a.id, { notifIds: ids });
}

/** Save an alarm and (re)schedule it. Returns its id. */
export async function saveAlarm(a: Omit<Alarm, 'id'> & { id?: string }) {
  const { save, patch, alarms } = useAlarms.getState();
  const old = alarms.find((x) => x.id === a.id);
  if (old) await cancelAll(old.notifIds);
  const id = save({ ...a, notifIds: [] });
  const ids = await scheduleAlarm({ ...a, id, notifIds: [] }, litToday());
  patch(id, { notifIds: ids });
  return id;
}

export async function deleteAlarm(a: Alarm) {
  await cancelAll(a.notifIds);
  useAlarms.getState().remove(a.id);
}
