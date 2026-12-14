/** One evening ping when today has no journal page. */
import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { dayKey, type Ms } from '@/lib/time';
import type { JournalData } from './store';

export function planJournal(snap: Snap, at: Ms): PingRequest[] {
  const j = snap.journal as JournalData | undefined;
  const nudges = snap.nudges as { journalAt: number | null } | undefined;
  const min = nudges ? nudges.journalAt : 1260;
  if (!j || min === null) return [];
  const today = dayKey(at);
  const written = live(j.entries).some((e) => e.day === today);
  return [{
    key: 'journal:evening', kind: 'journal', ownerId: 'evening', when: { type: 'daily', min },
    ...(written ? { skip: [today] } : {}),
    title: "Write today's page", body: 'Two lines is enough.', to: 'Journal',
  }];
}

registerPlanner('journal', ['journal', 'nudges'], planJournal);
