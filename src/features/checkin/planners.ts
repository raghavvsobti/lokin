import { registerPlanner } from '@/lib/notify';
import { stat } from '@/lib/stats';

import { planCheckin } from './logic';
import type { CheckinData } from './store';

// Every 3 hours (by default) while something is unanswered. Answering re-plans, so a question
// you answered never comes up again that day and a fully answered day goes quiet.
registerPlanner('checkin', ['checkin', 'today'], (snap, at) => {
  const d = snap.checkin as CheckinData | undefined;
  if (!d) return [];
  const meds = (stat('medicine.scheduled', undefined, at)?.length ?? 0) > 0;
  const modes = (snap.today as { modeDays?: Record<string, string> } | undefined)?.modeDays ?? {};
  return planCheckin(d, d.days, at, meds, (day) => modes[day] === 'Fasting').map((p) => ({
    key: `checkin:${p.day}:${p.min}`, kind: 'checkin' as const, ownerId: p.day, when: { type: 'once' as const, at: p.at },
    title: 'Quick check-in', body: p.body, to: 'CheckIn',
  }));
});
