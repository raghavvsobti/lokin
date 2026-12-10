import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { dayKey, type Ms } from '@/lib/time';
import { goalFor, isLit } from './logic';
import type { ZenData } from './store';

/**
 * One daily "Time to breathe" ping when a reminder time is set. Once today's goal is met, today's
 * ring is skipped and tomorrow's stays. It opens the last played session, or Zen mode when none.
 */
export function planZen(d: Pick<ZenData, 'sessions' | 'log' | 'baseGoalMin' | 'goalHistory' | 'reminderMin' | 'lastPlayedId'>, at: Ms): PingRequest[] {
  if (d.reminderMin === null) return [];
  const today = dayKey(at);
  const live = d.sessions.filter((s) => s.deletedAt === null);
  const last = live.find((s) => s.id === d.lastPlayedId);
  const goal = goalFor(d.baseGoalMin, d.goalHistory, today);
  const kindText = last ? `${last.name}. ${goal} minutes keeps your streak lit.` : `${goal} minutes keeps your streak lit.`;
  return [{
    key: 'zen:daily:0',
    kind: 'zen',
    ownerId: 'daily',
    when: { type: 'daily', min: d.reminderMin },
    ...(isLit(d.log, d.baseGoalMin, d.goalHistory, today) ? { skip: [today] } : {}),
    title: 'Time to breathe',
    body: kindText,
    to: last ? 'MeditatePlay' : 'Meditate',
    ...(last ? { params: { id: last.id } } : {}),
  }];
}

registerPlanner('zen', ['zen'], (snap: Snap, at) => planZen(snap.zen as ZenData, at));
