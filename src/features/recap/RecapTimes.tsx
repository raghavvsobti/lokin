import { useSettings } from '@/lib/settings';
import { Note, Sheet, TimeField } from '@/ui';
import { inWindow } from '@/lib/time';
import { useRecap } from './store';

/** Sheet for the weekly and monthly recap times. The Alarms row opens it. */
export function RecapTimes({ open, onClose }: { open: boolean; onClose: () => void }) {
  const prefs = useRecap((s) => s.prefs);
  const set = useRecap.getState();
  const st = useSettings((s) => s) as unknown as { quietOn?: boolean; quietFromMin?: number; quietToMin?: number };
  const quiet = (m: number) => !!st.quietOn && inWindow(m, st.quietFromMin ?? 1320, st.quietToMin ?? 360);
  const endText = (st.quietToMin ?? 360) % 1440;
  const hh = Math.floor(endText / 60);
  const mm = endText % 60;
  const end = `${hh % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${hh < 12 ? 'am' : 'pm'}`;
  return (
    <Sheet open={open} onClose={onClose} title="Recap times">
      <TimeField label="Weekly, Sunday" value={prefs.weeklyMin} onChange={set.setWeeklyMin} />
      <TimeField label="Monthly, 1st" value={prefs.monthlyMin} onChange={set.setMonthlyMin} />
      {quiet(prefs.weeklyMin) || quiet(prefs.monthlyMin) ? <Note>{`This lands in quiet hours, so it arrives at ${end}.`}</Note> : null}
    </Sheet>
  );
}
