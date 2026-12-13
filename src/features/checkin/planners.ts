import { registerPlanner } from '@/lib/notify';

import { planCheckin } from './logic';
import type { CheckinData } from './store';

// Every 3 hours (by default) while something is unanswered. Answering re-plans, so a question
// you answered never comes up again that day and a fully answered day goes quiet.
registerPlanner('checkin', ['checkin'], (snap, at) => {
  const d = snap.checkin as CheckinData | undefined;
  if (!d) return [];
  return planCheckin(d, d.days, at).map((p) => ({
    key: `checkin:${p.day}:${p.min}`, kind: 'checkin' as const, ownerId: p.day, when: { type: 'once' as const, at: p.at },
    title: 'Quick check-in', body: p.body, to: 'CheckIn',
  }));
});
