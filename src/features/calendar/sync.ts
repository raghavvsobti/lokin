import { addDays, todayIso } from './dates';
import { cancelAll, remindAt } from './remind';
import { fastSub, nextFastDay, useCalendar, type FastRule } from './store';

const EVENING = 20 * 60;

/**
 * Keep one "evening before" ping per fast rule for its next fast day.
 * Runs when the calendar opens and after a fast date changes.
 */
export async function syncFastReminders() {
  const { fasts, updateFast } = useCalendar.getState();
  const today = todayIso();
  for (const r of fasts) {
    const next = r.remind === 'None' ? null : nextFastDay(r, addDays(today, 1));
    const keep = next?.date;
    const stale = Object.entries(r.notifIds).filter(([d]) => d !== keep);
    if (stale.length) await cancelAll(stale.map(([, id]) => id));
    let ids: FastRule['notifIds'] = Object.fromEntries(Object.entries(r.notifIds).filter(([d]) => d === keep));
    if (next && !ids[next.date]) {
      const id = await remindAt(addDays(next.date, -1), EVENING, `${r.name} tomorrow`, `${fastSub(r)}. Meal reminders pause tomorrow.`, 'Calendar').catch(() => null);
      if (id) ids = { ...ids, [next.date]: id };
    }
    if (stale.length || Object.keys(ids).length !== Object.keys(r.notifIds).length) updateFast(r.id, { notifIds: ids });
  }
}

