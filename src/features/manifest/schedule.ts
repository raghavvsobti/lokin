import { cancel, scheduleDaily } from '@/lib/notify';
import type { Manifestation } from './store';
import { sortTimes } from './time';

/**
 * Replace a manifestation's daily pings: one per reminder time, each opening
 * ManifestSession (which picks the next pending session). Returns the new ids.
 */
export async function scheduleManifestation(m: Manifestation): Promise<string[]> {
  for (const id of m.notifs) {
    try { await cancel(id); } catch { /* already gone */ }
  }
  const times = sortTimes(m.times);
  const ids: string[] = [];
  for (let i = 0; i < times.length; i++) {
    try {
      const id = await scheduleDaily('manifest', `Manifest time. ${i + 1} of ${times.length} today`, m.text, times[i], 'ManifestSession');
      if (id) ids.push(id);
    } catch { /* no permission yet: the next save retries */ }
  }
  return ids;
}

export async function cancelManifestation(m: Manifestation) {
  for (const id of m.notifs) {
    try { await cancel(id); } catch { /* already gone */ }
  }
}
