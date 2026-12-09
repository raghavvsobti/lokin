import { useEffect } from 'react';

import { granted, scheduleAlarm } from './schedule';
import { useAlarms } from './store';

/**
 * Keeps alarms on the phone in step with the store: schedules any alarm that is
 * on but has no notifications yet, and moves the streak saver to tomorrow once
 * today is lit. Never asks for permission by itself.
 */
export function useAlarmSync(lit: boolean) {
  useEffect(() => {
    let live = true;
    (async () => {
      if (!(await granted())) return;
      const { alarms, patch } = useAlarms.getState();
      for (const a of alarms) {
        if (!live) return;
        const stale = a.on && (a.kind === 'saver' || a.notifIds.length === 0);
        if (!stale) continue;
        const ids = await scheduleAlarm(a, lit);
        patch(a.id, { notifIds: ids });
      }
    })();
    return () => { live = false; };
  }, [lit]);
}
