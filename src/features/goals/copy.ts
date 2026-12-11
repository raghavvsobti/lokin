/** One dry line under a goal gauge. */
export function arcCaption(g: { pct: number; behind: boolean; over: boolean; done: boolean }): string {
  if (g.done) return 'Done. Go brag.';
  if (g.over) return 'Overdue. Pick it back up.';
  if (g.pct <= 0) return 'Not started. Fine.';
  if (g.behind) return 'Behind pace. Still yours.';
  return 'Moving.';
}
