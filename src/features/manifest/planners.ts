import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { dayKey, type Min, type Ms } from '@/lib/time';
import { manifestPingText, markOf, sessionsOf, type Manifestation } from './logic';
import type { ManifestData } from './store';

/**
 * One daily ping per distinct reminder time. Two manifestations at the same time share one ping
 * that opens the first pending session. Once every session at that time is done today, today's ring
 * is skipped and tomorrow's stays (F6 `skip`).
 */
export function planManifest(data: Pick<ManifestData, 'items' | 'marks'>, at: Ms, fallbackMin: Min | null = null): PingRequest[] {
  const today = dayKey(at);
  const rings = data.items.filter((m: Manifestation) => m.deletedAt === null && m.pausedAt === null && m.cameTrueAt === null && m.slots.length > 0);
  const minutes = [...new Set(rings.flatMap((m) => m.slots.map((s) => s.minutes)))].sort((a, b) => a - b);
  const counting = sessionsOf(data.items, today);
  // Nobody has set a session time yet: one default morning ping, so Manifest still reaches a new account.
  if (!minutes.length) {
    if (fallbackMin === null) return [];
    return [{
      key: 'manifest:default:daily', kind: 'manifest', ownerId: 'default', when: { type: 'daily', min: fallbackMin },
      title: 'Time to manifest', body: 'Read your words and see what you want.', to: 'Manifest',
    }];
  }
  return minutes.map((min: Min) => {
    const here = rings.flatMap((m) => m.slots.filter((s) => s.minutes === min).map((slot) => ({ m, slot }))).sort((a, b) => a.m.createdAt - b.m.createdAt);
    const today_ = counting.filter((s) => s.slot.minutes === min);
    const finished = today_.length > 0 && today_.every((s) => markOf(data.marks, today, s.slot.id).done);
    const first = today_.find((s) => !markOf(data.marks, today, s.slot.id).done);
    const target = first ? { m: first.m, slot: first.slot } : here[0];
    const text = manifestPingText(here.map((h) => h.m), 2);
    return {
      key: `manifest:m${min}:daily`,
      kind: 'manifest',
      ownerId: `m${min}`,
      when: { type: 'daily', min },
      ...(finished ? { skip: [today] } : {}),
      title: text.title,
      body: text.body,
      to: 'ManifestSession',
      params: { id: target.m.id, slotId: target.slot.id, time: String(min) },
    } satisfies PingRequest;
  });
}

registerPlanner('manifest', ['manifest', 'nudges'], (snap: Snap, at) => {
  const n = snap.nudges as { manifestAt: Min | null } | undefined;
  return planManifest(snap.manifest as ManifestData, at, n ? n.manifestAt : 450);
});
