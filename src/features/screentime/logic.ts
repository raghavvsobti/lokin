import type { Day } from '@/lib/time';

/** One app as the phone reports it for a stretch of time. */
export type AppUse = { pkg: string; label: string; category: string; ms: number; opens?: number; self?: boolean };
export type AppLine = AppUse & { min: number; share: number };
export type Summary = { totalMin: number; apps: AppLine[]; categories: { name: string; min: number }[] };

const toMin = (ms: number) => Math.round(ms / 60000);

/** Total, apps by time and time per kind of app. */
export function summarize(list: readonly AppUse[]): Summary {
  const totalMs = list.reduce((a, x) => a + x.ms, 0);
  const apps = [...list].sort((a, b) => b.ms - a.ms).map((a) => ({ ...a, min: toMin(a.ms), share: totalMs ? a.ms / totalMs : 0 }));
  const cat = new Map<string, number>();
  for (const a of list) cat.set(a.category, (cat.get(a.category) ?? 0) + a.ms);
  const categories = [...cat.entries()].sort((a, b) => b[1] - a[1]).map(([name, ms]) => ({ name, min: toMin(ms) }));
  return { totalMin: toMin(totalMs), apps, categories };
}

/** How today compares with yesterday, in plain words. */
export function compareLine(today: number, yesterday: number | null): string {
  if (yesterday == null) return 'First day tracked. Tomorrow you get a comparison.';
  const d = today - yesterday;
  if (Math.abs(d) < 5) return 'About the same as yesterday.';
  return d < 0 ? `${-d}m less than yesterday. Big W.` : `${d}m more than yesterday.`;
}

/** A limit names a kind of app (Video, Games) or one app's package. */
export function limitStatus(limit: { pkg: string; minutes: number }, s: Summary): { used: number; text: string; over: boolean } {
  const byCat = s.categories.find((x) => x.name === limit.pkg);
  const used = byCat ? byCat.min : s.apps.find((a) => a.pkg === limit.pkg)?.min ?? 0;
  const left = limit.minutes - used;
  return { used, text: left < 0 ? `${-left}m over` : `${left}m left`, over: left < 0 };
}

/** Rows to store for one day. */
export const toRows = (day: Day, list: readonly AppUse[]) =>
  list.map((a) => ({ day, pkg: a.pkg, label: a.label, category: a.category, ms: Math.round(a.ms), source: 'usage-access' as const }));

/** A limit that went over today and has not been told about yet. */
export type DueAlert = { limit: { id: string; pkg: string; minutes: number }; used: number };

/**
 * Which limits to tell the person about: over today's usage, live, and not already told on `today`.
 * One notice per limit per day. In-app only: the app cannot read usage in the background yet, so no OS
 * notification is scheduled; the notice is raised when the Screen time page refreshes.
 */
export function dueAlerts(
  limits: readonly { id: string; pkg: string; minutes: number; lastAlertDay: Day | null; deletedAt: number | null }[],
  s: Summary,
  today: Day,
): DueAlert[] {
  return limits
    .filter((l) => l.deletedAt === null && l.lastAlertDay !== today)
    .map((l) => ({ limit: l, st: limitStatus(l, s) }))
    .filter((x) => x.st.over)
    .map((x) => ({ limit: { id: x.limit.id, pkg: x.limit.pkg, minutes: x.limit.minutes }, used: x.st.used }));
}
